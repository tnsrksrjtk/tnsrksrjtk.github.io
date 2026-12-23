/* 동구 아케이드 — 게임 11: 동구 블레이드 서바이벌 (넓은 아레나 자유 탐험 + 회전 칼날 서바이벌)
   2026-12-23 bl2: 전용 2D 아트(지형 데칼·테두리·환경 소품·실루엣 아웃라인·림라이트·라운드 체력바·보스 오라·잔상·칼날 궤적) · 타격감(Juice: 히트스톱·방향성 화면 흔들림·충격파 링·스파크·데미지/CRIT!/COMBO 팝업·레벨업/보스 배너) · Web Audio 전용 효과음 (밸런스·조작·속성 검·저장 로직 불변)
   몸 주위를 끝없이 도는 회전 칼날로 몰려오는 몬스터를 베는 서바이벌 (Three.js r147 + js/kit3d.js)
   · 넓은 사각 아레나(104×76) 자유 이동 · 플레이어 추적 카메라 · 미니맵
   · 칼날이 모두 부서져도 맵에 드랍되는 칼날 아이템으로 재장착 · 자석/폭발 배럴/가시 함정/회복/부스트 기믹 */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var SND = window.DGSound || { play: function () {} };
  var THREE = window.THREE;
  var K = window.Kit3D;

  /* ── 2026-12-23 bl2: 블레이드 전용 Web Audio 효과음 (DGSound 음소거·볼륨 연동) ── */
  var BLSFX = (function () {
    var AC = window.AudioContext || window.webkitAudioContext;
    var ctx = null, master = null;
    var lastAt = {};
    var count = 0;
    function getCfg() {
      try {
        if (SND && SND.getSettings) {
          var s = SND.getSettings();
          var muted = (SND.isMuted ? SND.isMuted() : !!s.mute);
          return { mute: !!muted, vol: Number(s.vol) };
        }
        if (SND && SND.isMuted) return { mute: !!SND.isMuted(), vol: 0.7 };
      } catch (e) {}
      return { mute: false, vol: 0.7 };
    }
    function ensure() {
      if (!AC) return null;
      if (!ctx) {
        try {
          ctx = new AC();
          master = ctx.createGain();
          master.gain.value = 0.6;
          master.connect(ctx.destination);
        } catch (e) { ctx = null; master = null; }
      }
      if (ctx && ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
      return ctx;
    }
    function gate(name, gap) {
      var cfg = getCfg();
      if (cfg.mute || cfg.vol <= 0) return 0;
      var now = (window.performance && performance.now) ? performance.now() : Date.now();
      var g = gap == null ? 32 : gap;
      if (lastAt[name] && now - lastAt[name] < g) return 0;
      lastAt[name] = now;
      if (!ensure() || !master) return 0;
      count++;
      try { master.gain.setTargetAtTime(Math.pow(cfg.vol, 1.5) * 0.85, ctx.currentTime, 0.012); }
      catch (e) { try { master.gain.value = Math.pow(cfg.vol, 1.5) * 0.85; } catch (e2) {} }
      return 1;
    }
    function tone(o) {
      try {
        var t0 = ctx.currentTime + (o.t || 0);
        var dur = o.d || 0.08, att = o.a || 0.004;
        var osc = ctx.createOscillator(), g = ctx.createGain();
        osc.type = o.type || 'square';
        osc.frequency.setValueAtTime(o.f, t0);
        if (o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), t0 + dur);
        var peak = Math.max(0.0003, o.v == null ? 0.12 : o.v);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(peak, t0 + att);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + att + dur);
        osc.connect(g); g.connect(master);
        osc.start(t0); osc.stop(t0 + att + dur + 0.03);
      } catch (e) {}
    }
    function noise(o) {
      try {
        var dur = o.d || 0.1, att = o.a || 0.003;
        var t0 = ctx.currentTime + (o.t || 0);
        var len = Math.max(1, Math.floor(ctx.sampleRate * dur));
        var buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
        for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
        var src = ctx.createBufferSource(); src.buffer = buf;
        var f = ctx.createBiquadFilter();
        f.type = o.type || 'lowpass';
        f.frequency.setValueAtTime(o.freq || 1200, t0);
        if (o.freq2) { try { f.frequency.exponentialRampToValueAtTime(Math.max(40, o.freq2), t0 + dur); } catch (e) {} }
        if (o.q) f.Q.value = o.q;
        var g = ctx.createGain();
        var peak = Math.max(0.0003, o.v == null ? 0.14 : o.v);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(peak, t0 + att);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + att + dur);
        src.connect(f); f.connect(g); g.connect(master);
        src.start(t0); src.stop(t0 + att + dur + 0.02);
      } catch (e) {}
    }
    function notes(list, type, vol) {
      for (var i = 0; i < list.length; i++) {
        var n = list[i];
        tone({ f: n[0], f2: n[4] || null, t: n[1], d: n[2], type: n[3] || type || 'square', v: n[5] == null ? (vol == null ? 0.12 : vol) : n[5] });
      }
    }
    var S = {
      /* 칼날 베기 — 금속성 스윕 */
      slash: function () {
        noise({ d: 0.085, freq: 2600, freq2: 900, type: 'bandpass', q: 1.3, v: 0.15 });
        tone({ f: 1350, f2: 700, d: 0.05, type: 'triangle', v: 0.05 });
      },
      /* 일반 타격 — 짧은 금속 틱 + 저역 툼 */
      hit: function () {
        noise({ d: 0.035, freq: 1900, q: 2, type: 'bandpass', v: 0.13 });
        tone({ f: 300, f2: 140, d: 0.045, type: 'triangle', v: 0.08 });
      },
      /* 크리티컬 히트 — 날카로운 고음 핑 + 서브 툼 */
      crit: function () {
        tone({ f: 1760, f2: 2640, d: 0.07, type: 'square', v: 0.075 });
        noise({ d: 0.08, freq: 3800, type: 'highpass', v: 0.12 });
        tone({ f: 150, f2: 60, d: 0.09, type: 'sine', v: 0.14 });
      },
      /* 적 처치 — 톡 터지는 소리 */
      kill: function () {
        noise({ d: 0.08, freq: 1200, freq2: 380, type: 'bandpass', q: 1.2, v: 0.12 });
        tone({ f: 520, f2: 260, d: 0.07, type: 'triangle', v: 0.08 });
      },
      /* 경험치 젬 수집 차임 — 콤보 단계(step)에 따라 피치 상승 */
      gem: function (step) {
        var st = Math.max(0, Math.min(14, step | 0));
        var f = 880 * Math.pow(2, st / 12);
        tone({ f: f, d: 0.05, type: 'sine', v: 0.085 });
        tone({ f: f * 1.5, d: 0.09, type: 'sine', t: 0.035, v: 0.075 });
      },
      /* 레벨업 팡파르 */
      levelup: function () {
        notes([[523, 0, 0.09, 'square', 0.1], [659, 0.09, 0.09, 'square', 0.1], [784, 0.18, 0.09, 'square', 0.11], [1047, 0.27, 0.12, 'square', 0.12], [1319, 0.39, 0.24, 'square', 0.13]], 'square');
        noise({ d: 0.3, freq: 4200, type: 'highpass', t: 0.12, v: 0.05 });
      },
      /* 웨이브 시작 — 짧은 경적 */
      wave: function () {
        tone({ f: 294, f2: 392, d: 0.28, type: 'triangle', v: 0.1 });
        tone({ f: 440, d: 0.36, type: 'triangle', t: 0.12, v: 0.07 });
      },
      /* 보스 등장 경고음 — 낮게 우르릉거리는 경보 */
      bossWarn: function () {
        tone({ f: 98, f2: 66, d: 0.55, type: 'sawtooth', v: 0.2 });
        tone({ f: 65, f2: 48, d: 0.6, type: 'square', v: 0.12 });
        tone({ f: 392, f2: 294, d: 0.22, type: 'square', t: 0.12, v: 0.07 });
        tone({ f: 392, f2: 294, d: 0.22, type: 'square', t: 0.42, v: 0.07 });
      },
      /* 보스 격파 팡파르 */
      victory: function () {
        notes([[523, 0, 0.1, 'square', 0.11], [659, 0.1, 0.1, 'square', 0.11], [784, 0.2, 0.1, 'square', 0.12], [1047, 0.3, 0.12, 'square', 0.13], [1319, 0.42, 0.34, 'square', 0.14]], 'square');
        noise({ d: 0.5, freq: 5200, type: 'highpass', t: 0.3, v: 0.05 });
      },
      /* 피격 경고 */
      hurt: function () {
        tone({ f: 420, f2: 150, d: 0.16, type: 'sawtooth', v: 0.16 });
        tone({ f: 640, d: 0.07, type: 'square', t: 0.13, v: 0.08 });
      },
      /* 폭발 · 충격파 저역 */
      shock: function () {
        tone({ f: 180, f2: 55, d: 0.2, type: 'sine', v: 0.2 });
        noise({ d: 0.16, freq: 900, freq2: 220, type: 'lowpass', v: 0.18 });
      }
    };
    function play(name, gap, arg) {
      if (!gate(name, gap)) return;
      var fn = S[name];
      if (!fn) return;
      try { fn(arg); } catch (e) {}
    }
    return {
      play: play,
      count: function () { return count; },
      reset: function () { count = 0; lastAt = {}; }
    };
  })();

  var BEST_KEY = 'best_blade';
  var BEST_SCORE_KEY = 'best_blade_score';
  var MAX_BLADES = 12;
  var WAVES_PER_STAGE = 3;
  var TAU = Math.PI * 2;
  var ENEMY_CAP = 24;

  /* ── 넓은 사각 아레나 맵 경계 ─────────────────── */
  var MAP = { x0: -52, x1: 52, z0: -38, z1: 38 };
  var MAP_W = MAP.x1 - MAP.x0, MAP_D = MAP.z1 - MAP.z0;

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
    playerSpeed: 7.8,
    heroR: 0.66,
    bladeBaseR: 2.6,
    bladeGrowR: 0.14,
    bladeBaseSpeed: 3.0,
    bladeDmg: 2.6,
    bladeCd: 0.4,
    expBase: 6,
    enemyMaxSpdRatio: 0.98
  };

  var ENEMY = {
    slime: { hp: 3.4, spd: 5.4, r: 0.85, h: 0.7, score: 12, exp: 1, fx: 0x5fe08f, name: '슬라임' },
    goblin: { hp: 5.0, spd: 6.9, r: 0.8, h: 0.95, score: 18, exp: 1, fx: 0x9ad86a, name: '고블린' },
    spike: { hp: 6.2, spd: 5.8, r: 0.95, h: 0.8, score: 28, exp: 2, breaks: true, fx: 0xff6f86, name: '가시 슬라임' },
    shield: { hp: 12, spd: 4.7, r: 1.05, h: 1.15, score: 40, exp: 3, breaks: true, armor: 0.5, fx: 0xa9c0f0, name: '방패병' },
    saw: { hp: 18, spd: 6.4, r: 1.15, h: 1.0, score: 65, exp: 4, breaks: true, armor: 0.6, fx: 0xffb020, name: '회전톱날' }
  };

  /* ── 속성 검 (스테이지마다 해금) ────────────────── */
  var ELEM = {
    fire:  { key: 'fire',  name: '불검',   em: '🔥', desc: '몹이 다가오면 불꽃을 쏘아 태웁니다' },
    bolt:  { key: 'bolt',  name: '전기검', em: '⚡', desc: '몹이 다가오면 번개를 쏘아 감전시킵니다' },
    dark:  { key: 'dark',  name: '암흑검', em: '🌑', desc: '강력한 암흑 검기가 적을 꿰뚫습니다' }
  };
  var ELEM_ORDER = ['fire', 'bolt', 'dark'];
  var ELEM_STAGE = { fire: 1, bolt: 2, dark: 3 };

  /* ── 모듈 자체 스타일 ─────────────────────────── */
  var CSS = [
    '.bl-root{position:relative;width:100%;display:flex;flex-direction:column;gap:10px}',
    '.bl-stage-wrap{position:relative;width:100%;aspect-ratio:16/9;overflow:hidden;border-radius:16px;background:#0a1224;',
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
    '.bl-buffs{display:flex;gap:5px;flex-wrap:wrap;justify-content:flex-end}',
    '.bl-buff{font-size:11px;font-weight:900;padding:2px 8px;border-radius:999px;color:#0b1220;background:#7df3ff;display:none}',
    '.bl-buff.on{display:inline-block;animation:blPop .3s ease}',
    '.bl-buff.magnet{background:#c58bff}',
    '.bl-buff.boost{background:#7dffb0}',
    '.bl-minimap{position:absolute;right:8px;top:74px;z-index:3;width:154px;height:112px;border-radius:10px;',
    'border:1.5px solid rgba(125,243,255,.5);background:rgba(6,12,26,.72);box-shadow:0 4px 14px rgba(0,0,0,.4);pointer-events:none}',
    '.bl-noBlades{position:absolute;left:50%;bottom:14px;transform:translateX(-50%);z-index:4;display:none;',
    'padding:5px 14px;border-radius:999px;font-size:13px;font-weight:900;color:#fff;white-space:nowrap;',
    'background:rgba(200,40,70,.88);border:1px solid rgba(255,180,190,.7);box-shadow:0 0 18px rgba(255,60,90,.5);animation:blBlink 0.9s ease-in-out infinite}',
    '.bl-noBlades.on{display:block}',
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
    '.bl-banner.warn{color:#ffd6a0;text-shadow:0 0 20px rgba(255,140,40,.9),0 4px 0 rgba(0,0,0,.4)}',
    '.bl-banner.level{color:#fff2a0;text-shadow:0 0 22px rgba(255,220,90,.95),0 4px 0 rgba(0,0,0,.4)}',
    '.bl-pops{position:absolute;inset:0;pointer-events:none;z-index:4;overflow:hidden}',
    '.bl-pop{position:absolute;transform:translate(-50%,-50%);font-weight:900;font-size:15px;',
    'font-family:var(--mono,monospace);text-shadow:0 2px 6px rgba(0,0,0,.6);animation:blFloat .8s ease-out forwards}',
    '.bl-pop.dmg{font-size:13px;color:#eaf6ff;text-shadow:0 1px 4px rgba(0,0,0,.8)}',
    '.bl-pop.crit{font-size:21px;color:#ffe27a;text-shadow:0 0 14px rgba(255,180,40,.95),0 2px 0 rgba(0,0,0,.55);animation:blFloatCrit .95s ease-out forwards}',
    '.bl-pop.combo{font-size:20px;color:#9ff6ff;text-shadow:0 0 16px rgba(90,230,255,.95),0 2px 0 rgba(0,0,0,.5);animation:blFloatCrit 1.05s ease-out forwards}',
    '.bl-flash{position:absolute;inset:0;z-index:2;pointer-events:none;opacity:0;background:#ff3b5c;mix-blend-mode:screen;transition:opacity .22s ease}',
    '.bl-flash.on{opacity:.38;transition:opacity .02s ease}',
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
    '@keyframes blFloatCrit{0%{opacity:0;transform:translate(-50%,-50%) scale(.55)}18%{opacity:1;transform:translate(-50%,-62%) scale(1.3)}100%{opacity:0;transform:translate(-50%,-180%) scale(1.05)}}',
    '@keyframes blBlink{0%,100%{opacity:1}50%{opacity:.55}}',
    '.bl-left{display:flex;flex-direction:column;gap:4px;align-items:flex-start}',
    '.bl-elems{display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-start}',
    '.bl-elem{font-size:10.5px;font-weight:900;letter-spacing:-.01em;padding:2px 7px;border-radius:999px;',
    'color:#93a6c8;background:rgba(8,16,34,.66);border:1px solid rgba(255,255,255,.18);opacity:.55;',
    'white-space:nowrap;transition:opacity .2s ease}',
    '.bl-elem.on{opacity:1;color:#0b1220;border-color:transparent;text-shadow:none}',
    '.bl-elem.fire.on{background:#ff9a4a;box-shadow:0 0 10px rgba(255,130,60,.65)}',
    '.bl-elem.bolt.on{background:#8fe0ff;box-shadow:0 0 10px rgba(120,210,255,.65)}',
    '.bl-elem.dark.on{background:#c08bff;box-shadow:0 0 10px rgba(170,90,255,.65)}',
    '.bl-elem.pop{animation:blPop .5s ease}',
    '.bl-unlock{position:absolute;left:50%;top:27%;transform:translate(-50%,-50%) scale(.9);z-index:4;',
    'pointer-events:none;opacity:0;text-align:center;padding:8px 18px;border-radius:14px;',
    'background:linear-gradient(180deg,rgba(28,14,46,.88),rgba(10,8,24,.82));border:1px solid rgba(185,125,255,.55);',
    'box-shadow:0 0 26px rgba(150,80,255,.38);transition:opacity .25s ease,transform .25s ease}',
    '.bl-unlock.show{opacity:1;transform:translate(-50%,-50%) scale(1)}',
    '.bl-unlock b{display:block;font-size:19px;font-weight:900;color:#fff;text-shadow:0 0 16px rgba(255,220,120,.85)}',
    '.bl-unlock span{display:block;margin-top:3px;font-size:11.5px;font-weight:700;color:#dcc9ff}',
    '@media (max-width:520px){',
    '.bl-bladebox{padding:4px 9px}.bl-bladebox .n{font-size:22px}.bl-exp{width:38px}',
    '.bl-banner{font-size:21px}.bl-gauge{padding:5px 7px;font-size:11px}',
    '.bl-minimap{width:96px;height:70px;top:52px;right:6px}',
    '.bl-noBlades{font-size:11px;padding:4px 10px}',
    '.bl-elem{font-size:9px;padding:1px 5px}',
    '.bl-unlock b{font-size:16px}.bl-unlock span{font-size:10.5px}',
    '.bl-hint{font-size:11.5px}}',
    '@media (prefers-reduced-motion:reduce){.bl-combo.on,.bl-noBlades.on{animation:none}}'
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

    function arm(side) {
      var sh = new THREE.Group();
      sh.position.set(0.36 * side, 0.52, 0);
      hips.add(sh);
      /* bl2: 어깨 견갑(실루엣 강화) */
      var pad = new THREE.Mesh(K.sphereGeo(0.2, 10), gold);
      pad.scale.set(1.4, 0.72, 1.25);
      pad.position.set(0.03 * side, 0.03, 0);
      sh.add(pad);
      var padRim = new THREE.Mesh(K.boxGeo(0.42, 0.06, 0.34), steel);
      padRim.position.set(0.04 * side, 0.11, 0);
      sh.add(padRim);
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

    var cape = new THREE.Group();
    cape.position.set(0, 0.5, -0.22);
    hips.add(cape);
    var capeMesh = new THREE.Mesh(K.boxGeo(0.54, 0.72, 0.06), red);
    capeMesh.position.y = -0.34;
    cape.add(capeMesh);

    var mark = new THREE.Mesh(K.geo('blMark', function () {
      var t = new THREE.TorusGeometry(0.62, 0.045, 5, 26);
      t.rotateX(-Math.PI / 2);
      return t;
    }), new THREE.MeshBasicMaterial({ color: 0x7df3ff, transparent: true, opacity: 0.55 }));
    mark.position.y = 0.06;
    g.add(mark);

    /* bl2: 림라이트(하늘빛) 후광 */
    var halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: K.glowTexture('rgba(150,225,255,.9)'), color: 0x8fd8ff,
      transparent: true, opacity: 0.26, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    halo.scale.set(2.6, 2.6, 1);
    halo.position.set(0, 1.15, 0);
    g.add(halo);

    g.userData = { hips: hips, head: headG, armL: armL, armR: armR, legL: legL, legR: legR, cape: cape, mark: mark, halo: halo, capeMesh: capeMesh, plume: plume };
    return g;
  }

  /* ── 칼날 (속성별 외형) ───────────────────────── */
  var BLADE_LOOK = {
    steel: { metal: 0xdff9ff, metalEmi: 0x2fa8d8, edge: 0x7df3ff, hilt: 0xffcf5a, hiltEmi: 0x6b4400,
             glow: 'rgba(130,240,255,.95)', gc: 0xa8f7ff, bscale: 1.32 },
    fire:  { metal: 0xffc38a, metalEmi: 0xd83800, edge: 0xfff0a0, hilt: 0x7a2a10, hiltEmi: 0x4a1000,
             glow: 'rgba(255,150,60,.95)', gc: 0xff8a3c, bscale: 1.36 },
    bolt:  { metal: 0xdff2ff, metalEmi: 0x2a6ad8, edge: 0xfff27a, hilt: 0x35407a, hiltEmi: 0x10205a,
             glow: 'rgba(150,225,255,.95)', gc: 0x9fe4ff, bscale: 1.34 },
    dark:  { metal: 0x33224a, metalEmi: 0x6a1ab0, edge: 0xc98bff, hilt: 0x1a1020, hiltEmi: 0x3a0a5a,
             glow: 'rgba(180,90,255,.95)', gc: 0xb45cff, bscale: 1.5 }
  };
  var bladeGlowMats = {};
  function bladeGlowMat(type) {
    if (!bladeGlowMats[type]) {
      var L = BLADE_LOOK[type];
      bladeGlowMats[type] = new THREE.SpriteMaterial({
        map: K.glowTexture(L.glow), color: L.gc,
        transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false
      });
    }
    return bladeGlowMats[type];
  }
  function buildBlade(type) {
    var t = BLADE_LOOK[type] ? type : 'steel';
    var L = BLADE_LOOK[t];
    var g = new THREE.Group();
    var steel = K.mat(L.metal, { metal: 0.85, rough: 0.16, emissive: L.metalEmi, emi: 0.6 });
    var edge = K.mat(L.edge, { basic: true });
    var hilt = K.mat(L.hilt, { metal: 0.55, rough: 0.4, emissive: L.hiltEmi, emi: 0.5 });

    if (t === 'dark') {
      /* 암흑검: 넓은 사신 대검 + 두 갈래 뿔 + 보랏빛 오라 */
      var db = new THREE.Mesh(K.boxGeo(0.34, 0.17, 1.24), steel);
      db.position.z = 0.68;
      g.add(db);
      var dbE1 = new THREE.Mesh(K.boxGeo(0.08, 0.1, 1.2), edge);
      dbE1.position.set(0.17, 0, 0.66);
      g.add(dbE1);
      var dbE2 = dbE1.clone();
      dbE2.position.x = -0.17;
      g.add(dbE2);
      var dtip = new THREE.Mesh(K.coneGeo(0.19, 0.52, 4), steel);
      dtip.rotation.x = Math.PI / 2;
      dtip.position.z = 1.56;
      dtip.scale.set(1, 1, 0.4);
      g.add(dtip);
      [1, -1].forEach(function (s) {
        var prong = new THREE.Mesh(K.coneGeo(0.075, 0.54, 4), edge);
        prong.position.set(0.21 * s, 0.05, 0.44);
        prong.rotation.x = -1.05;
        prong.rotation.z = 0.22 * s;
        g.add(prong);
      });
      var knob = new THREE.Mesh(K.sphereGeo(0.12, 8), K.mat(0x1a1020, { rough: 0.5 }));
      knob.position.z = -0.3;
      g.add(knob);
      var dgrip = new THREE.Mesh(K.cylGeo(0.075, 0.075, 0.4, 8), hilt);
      dgrip.rotation.x = Math.PI / 2;
      dgrip.position.z = -0.14;
      g.add(dgrip);
      var dguard = new THREE.Mesh(K.boxGeo(0.54, 0.11, 0.12), hilt);
      dguard.position.z = 0.1;
      g.add(dguard);
    } else if (t === 'bolt') {
      /* 전기검: 지그재그로 꺾인 날 + 노란 절단면 */
      var offs = [0.07, -0.06, 0.05];
      for (var bi = 0; bi < 3; bi++) {
        var seg = new THREE.Mesh(K.boxGeo(0.17, 0.2, 0.4), steel);
        seg.position.set(offs[bi], 0, 0.32 + bi * 0.36);
        seg.rotation.z = offs[bi] > 0 ? -0.13 : 0.13;
        g.add(seg);
        var eg = new THREE.Mesh(K.boxGeo(0.05, 0.07, 0.36), edge);
        eg.position.set(offs[bi] + 0.085, 0.06, 0.32 + bi * 0.36);
        g.add(eg);
      }
      var btip = new THREE.Mesh(K.coneGeo(0.15, 0.46, 4), steel);
      btip.rotation.x = Math.PI / 2;
      btip.position.set(0.02, 0, 1.44);
      btip.scale.set(1, 1, 0.55);
      g.add(btip);
      var bgrip = new THREE.Mesh(K.boxGeo(0.13, 0.13, 0.34), hilt);
      bgrip.position.z = -0.08;
      g.add(bgrip);
      var bguard = new THREE.Mesh(K.boxGeo(0.42, 0.09, 0.1), edge);
      bguard.position.z = 0.1;
      g.add(bguard);
    } else if (t === 'fire') {
      /* 불검: 물결 지느러미 + 불꽃 촉 */
      var fbody = new THREE.Mesh(K.boxGeo(0.17, 0.3, 1.0), steel);
      fbody.position.z = 0.58;
      g.add(fbody);
      var ftip = new THREE.Mesh(K.coneGeo(0.15, 0.46, 4), steel);
      ftip.rotation.x = Math.PI / 2;
      ftip.position.z = 1.3;
      ftip.scale.set(1, 1, 0.7);
      g.add(ftip);
      [1, -1].forEach(function (s) {
        for (var w = 0; w < 3; w++) {
          var fin = new THREE.Mesh(K.coneGeo(0.085, 0.36, 4), edge);
          fin.position.set(0.1 * s, 0.19, 0.34 + w * 0.3);
          fin.rotation.x = -0.35;
          fin.rotation.z = 0.5 * s;
          fin.scale.set(1, 1, 0.7);
          g.add(fin);
        }
      });
      var tongue = new THREE.Mesh(K.coneGeo(0.1, 0.42, 5), edge);
      tongue.position.set(0, 0.22, 0.92);
      tongue.rotation.x = -0.18;
      g.add(tongue);
      var fgrip = new THREE.Mesh(K.boxGeo(0.13, 0.13, 0.34), hilt);
      fgrip.position.z = -0.08;
      g.add(fgrip);
      var fguard = new THREE.Mesh(K.boxGeo(0.42, 0.09, 0.1), hilt);
      fguard.position.z = 0.12;
      g.add(fguard);
    } else {
      /* 기본 강철 검 (기존 모양) */
      var sbody = new THREE.Mesh(K.boxGeo(0.16, 0.32, 1.0), steel);
      sbody.position.z = 0.58;
      g.add(sbody);
      var stip = new THREE.Mesh(K.coneGeo(0.14, 0.38, 4), steel);
      stip.rotation.x = Math.PI / 2;
      stip.position.z = 1.26;
      stip.scale.set(1, 1, 0.6);
      g.add(stip);
      var eg1 = new THREE.Mesh(K.boxGeo(0.05, 0.09, 1.06), edge);
      eg1.position.set(0, 0.19, 0.58);
      g.add(eg1);
      var eg2 = new THREE.Mesh(K.boxGeo(0.05, 0.09, 1.0), edge);
      eg2.position.set(0, -0.19, 0.56);
      g.add(eg2);
      var sgrip = new THREE.Mesh(K.boxGeo(0.13, 0.13, 0.34), hilt);
      sgrip.position.z = -0.08;
      g.add(sgrip);
      var sguard = new THREE.Mesh(K.boxGeo(0.4, 0.09, 0.1), hilt);
      sguard.position.z = 0.12;
      g.add(sguard);
    }

    var glow = new THREE.Sprite(bladeGlowMat(t));
    var gs = t === 'dark' ? 1.9 : 1.5;
    glow.scale.set(gs, gs, 1);
    glow.position.z = 0.6;
    g.add(glow);
    /* bl2: 날 끝 메탈릭 글린트(반짝임 스타) */
    var glint = new THREE.Sprite(new THREE.SpriteMaterial({
      map: starTexture(), color: L.gc, transparent: true, opacity: 0.45,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    glint.scale.set(0.82, 0.82, 1);
    glint.position.set(0, 0.12, 0.72);
    g.add(glint);
    g.userData = { type: t, bscale: L.bscale, cd: rand(0.3, 1.2), glow: glow, glint: glint };
    return g;
  }

  /* ── 2026-12-23 bl2: 2D 아트 공용 헬퍼 (실루엣 아웃라인 · 라운드 체력바 · 스타/스파크/잔상 텍스처) ── */
  var outlineMats = {};
  function getOutlineMat(color) {
    color = color || 0x121829;
    if (!outlineMats[color]) outlineMats[color] = new THREE.MeshBasicMaterial({ color: color, side: THREE.BackSide });
    return outlineMats[color];
  }
  function addOutlineMesh(mesh, k, color) {
    if (!mesh) return null;
    var o = new THREE.Mesh(mesh.geometry, getOutlineMat(color));
    o.position.copy(mesh.position);
    o.rotation.copy(mesh.rotation);
    o.scale.copy(mesh.scale).multiplyScalar(k || 1.09);
    if (mesh.parent) mesh.parent.add(o);
    return o;
  }
  function restoreFlashMesh(mesh, whiteM) {
    var ud = mesh && mesh.userData;
    if (!ud || !ud.flashList) return;
    for (var i = 0; i < ud.flashList.length; i++) {
      var fm = ud.flashList[i];
      fm.mesh.material = whiteM ? whiteM : fm.mat;
    }
  }
  var _hpTex = null;
  function hpTextures() {
    if (_hpTex) return _hpTex;
    var bg = K.canvasTex(64, 18, function (g) {
      g.clearRect(0, 0, 64, 18);
      g.beginPath(); g.moveTo(9, 1); g.arcTo(63, 1, 63, 17, 8); g.arcTo(63, 17, 1, 17, 8); g.arcTo(1, 17, 1, 1, 8); g.arcTo(1, 1, 63, 1, 8); g.closePath();
      g.fillStyle = 'rgba(7,10,22,.88)'; g.fill();
      g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.85)'; g.stroke();
      g.beginPath(); g.moveTo(8, 4.5); g.arcTo(60, 4.5, 60, 13.5, 4.5); g.arcTo(60, 13.5, 4, 13.5, 4.5); g.arcTo(4, 13.5, 4, 4.5, 4.5); g.arcTo(4, 4.5, 60, 4.5, 4.5); g.closePath();
      g.fillStyle = 'rgba(255,255,255,.12)'; g.fill();
    });
    var fill = K.canvasTex(64, 18, function (g) {
      g.clearRect(0, 0, 64, 18);
      g.beginPath(); g.moveTo(8, 4); g.arcTo(61, 4, 61, 14, 5); g.arcTo(61, 14, 3, 14, 5); g.arcTo(3, 14, 3, 4, 5); g.arcTo(3, 4, 61, 4, 5); g.closePath();
      g.fillStyle = '#ffffff'; g.fill();
    });
    _hpTex = { bg: bg, fill: fill };
    return _hpTex;
  }
  function makeHpBar() {
    var tx = hpTextures();
    var grp = new THREE.Group();
    var bg = new THREE.Mesh(K.planeGeo(1.1, 0.31), new THREE.MeshBasicMaterial({ map: tx.bg, transparent: true, depthWrite: false, depthTest: false }));
    bg.renderOrder = 30;
    grp.add(bg);
    var fill = new THREE.Mesh(K.planeGeo(0.95, 0.17), new THREE.MeshBasicMaterial({ map: tx.fill, transparent: true, depthWrite: false, depthTest: false }));
    fill.position.z = 0.01;
    fill.renderOrder = 31;
    grp.add(fill);
    grp.renderOrder = 30;
    return { grp: grp, bg: bg, fill: fill };
  }
  var _starTex = null, _sparkTex = null, _streakTex = null, _ghostTex = null;
  function starTexture() {
    if (_starTex) return _starTex;
    _starTex = K.canvasTex(64, 64, function (g) {
      var gr = g.createRadialGradient(32, 32, 0, 32, 32, 30);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.22, 'rgba(255,255,255,.85)');
      gr.addColorStop(0.55, 'rgba(255,255,255,.22)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      g.fillStyle = 'rgba(255,255,255,.92)';
      g.beginPath(); g.moveTo(32, 2); g.lineTo(36, 28); g.lineTo(62, 32); g.lineTo(36, 36); g.lineTo(32, 62); g.lineTo(28, 36); g.lineTo(2, 32); g.lineTo(28, 28); g.closePath(); g.fill();
    });
    return _starTex;
  }
  function streakTexture() {
    if (_streakTex) return _streakTex;
    _streakTex = K.canvasTex(64, 24, function (g) {
      var gr = g.createLinearGradient(0, 0, 64, 0);
      gr.addColorStop(0, 'rgba(255,255,255,0)');
      gr.addColorStop(0.55, 'rgba(255,255,255,.45)');
      gr.addColorStop(1, 'rgba(255,255,255,1)');
      g.fillStyle = gr;
      g.beginPath(); g.ellipse(32, 12, 31, 9, 0, 0, Math.PI * 2); g.fill();
    });
    return _streakTex;
  }
  function ghostTexture() {
    if (_ghostTex) return _ghostTex;
    _ghostTex = K.canvasTex(64, 96, function (g) {
      var gr = g.createRadialGradient(32, 58, 2, 32, 58, 44);
      gr.addColorStop(0, 'rgba(255,255,255,.95)');
      gr.addColorStop(0.45, 'rgba(180,235,255,.55)');
      gr.addColorStop(1, 'rgba(120,200,255,0)');
      g.fillStyle = gr;
      g.beginPath(); g.ellipse(32, 58, 22, 30, 0, 0, Math.PI * 2); g.fill();
      var gr2 = g.createRadialGradient(32, 20, 1, 32, 20, 18);
      gr2.addColorStop(0, 'rgba(255,255,255,.95)');
      gr2.addColorStop(1, 'rgba(150,220,255,0)');
      g.fillStyle = gr2;
      g.beginPath(); g.arc(32, 20, 16, 0, Math.PI * 2); g.fill();
    });
    return _ghostTex;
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
      ud.body = tunic; ud.headMesh = ghead;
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
      ud.body = sbod; ud.headMesh = shelm;
      ud.shield = sh;
    } else {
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
      ud.body = base; ud.headMesh = heady;
    }
    /* bl2: 2D 실루엣 아웃라인 · 라운드 체력바 · 피격 화이트 플래시 목록 */
    var oc = { slime: 0x0a2e1c, goblin: 0x2c1e0c, spike: 0x3a0f1a, shield: 0x16223e, saw: 0x2e2208 }[kind];
    ud.outline = addOutlineMesh(ud.body, 1.09, oc);
    if (ud.headMesh) ud.outlineHead = addOutlineMesh(ud.headMesh, 1.12, oc);
    ud.flashList = [];
    if (ud.body) ud.flashList.push({ mesh: ud.body, mat: ud.body.material });
    if (ud.headMesh) ud.flashList.push({ mesh: ud.headMesh, mat: ud.headMesh.material });
    ud.hpBar = makeHpBar();
    ud.hpBar.grp.position.y = (ENEMY[kind] ? ENEMY[kind].h : 1) + 0.72;
    ud.hpBar.grp.visible = false;
    g.add(ud.hpBar.grp);
    g.userData = ud;
    return g;
  }

  /* ── 보스 (투구·갑옷·망토·대검) ────────────────── */
  function buildBoss(stage) {
    var g = new THREE.Group();
    var odd = stage % 2 === 1;
    var armor = K.mat(odd ? 0x7b90c8 : 0x9c5570, { metal: 0.34, rough: 0.42, emissive: 0x1c2a4a, emi: 0.3 });
    var armor2 = K.mat(odd ? 0x53628f : 0x74405a, { metal: 0.3, rough: 0.5, emissive: 0x141d33, emi: 0.32 });
    var trim = K.mat(0xf0cc72, { metal: 0.5, rough: 0.32, emissive: 0x5a4200, emi: 0.45 });
    var darkM = K.mat(0x2f3757, { rough: 0.6 });
    var glowC = odd ? 0x7df3ff : 0xff8a3c;
    var glowM = K.mat(glowC, { basic: true });
    var bright = K.mat(odd ? 0xc6d4e8 : 0xe0ccd6, { metal: 0.5, rough: 0.26, emissive: 0x4a6a86, emi: 0.4 });
    var steelEdge = K.mat(0xf4fbff, { metal: 0.5, rough: 0.2, emissive: 0xa8d8ff, emi: 0.62 });
    addShadow(g, 1.75);

    /* bl2: 보스 오라(은은한 발광 장막) */
    var aura = new THREE.Sprite(new THREE.SpriteMaterial({
      map: K.glowTexture('rgba(225,240,255,.9)'), color: glowC,
      transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    aura.scale.set(6.6, 6.6, 1);
    aura.position.y = 2.1;
    g.add(aura);

    var ring = new THREE.Mesh(K.geo('blBossRing', function () { return new THREE.TorusGeometry(1.5, 0.09, 5, 32); }),
      new THREE.MeshBasicMaterial({ color: glowC, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    g.add(ring);

    function leg(side) {
      var lg = new THREE.Group();
      lg.position.set(0.42 * side, 0, 0);
      g.add(lg);
      var thigh = new THREE.Mesh(K.boxGeo(0.42, 0.62, 0.44), armor2);
      thigh.position.y = 0.92;
      lg.add(thigh);
      var knee = new THREE.Mesh(K.sphereGeo(0.19, 8), trim);
      knee.position.set(0, 0.62, 0.16);
      lg.add(knee);
      var shin = new THREE.Mesh(K.boxGeo(0.36, 0.56, 0.4), armor);
      shin.position.y = 0.32;
      lg.add(shin);
      var boot = new THREE.Mesh(K.boxGeo(0.46, 0.22, 0.66), trim);
      boot.position.set(0, 0.1, 0.08);
      lg.add(boot);
      return lg;
    }
    var legL = leg(-1), legR = leg(1);

    var pelvis = new THREE.Mesh(K.boxGeo(0.92, 0.3, 0.66), armor2);
    pelvis.position.y = 1.28;
    g.add(pelvis);
    [-0.34, 0, 0.34].forEach(function (ox, i) {
      var fauld = new THREE.Mesh(K.boxGeo(0.3, 0.42, 0.12), armor);
      fauld.position.set(ox, 1.06, i === 1 ? 0.34 : 0.24);
      fauld.rotation.x = 0.12;
      g.add(fauld);
    });

    var torso = new THREE.Group();
    torso.position.y = 1.44;
    g.add(torso);
    var belly = new THREE.Mesh(K.boxGeo(0.78, 0.5, 0.6), armor2);
    belly.position.y = 0.24;
    torso.add(belly);
    var chest = new THREE.Mesh(K.boxGeo(1.08, 0.72, 0.68), armor);
    chest.position.y = 0.78;
    torso.add(chest);
    var chestTrim = new THREE.Mesh(K.boxGeo(0.9, 0.1, 0.72), trim);
    chestTrim.position.y = 0.44;
    torso.add(chestTrim);
    var collar = new THREE.Mesh(K.boxGeo(0.6, 0.16, 0.5), trim);
    collar.position.y = 1.16;
    torso.add(collar);
    var core = new THREE.Mesh(K.geo('blBossCore', function () { return new THREE.OctahedronGeometry(0.22, 0); }), glowM);
    core.position.set(0, 0.78, 0.4);
    torso.add(core);
    var coreGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: K.glowTexture('rgba(230,250,255,.85)'), color: glowC,
      transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    coreGlow.scale.set(1.0, 1.0, 1);
    coreGlow.position.set(0, 0.78, 0.46);
    torso.add(coreGlow);

    function pauldron(side) {
      var p = new THREE.Group();
      p.position.set(0.58 * side, 1.02, 0);
      torso.add(p);
      var plate = new THREE.Mesh(K.boxGeo(0.58, 0.3, 0.74), armor);
      plate.rotation.z = -0.4 * side;
      plate.position.x = 0.06 * side;
      p.add(plate);
      var rim = new THREE.Mesh(K.boxGeo(0.6, 0.09, 0.78), trim);
      rim.position.set(0.09 * side, -0.15, 0);
      rim.rotation.z = -0.4 * side;
      p.add(rim);
      for (var s = 0; s < 2; s++) {
        var spk = new THREE.Mesh(K.coneGeo(0.09, 0.42, 5), steelEdge);
        spk.position.set((0.14 + s * 0.16) * side, 0.2, -0.14 + s * 0.28);
        spk.rotation.z = -0.5 * side;
        spk.rotation.x = -0.15;
        p.add(spk);
      }
      return p;
    }
    var paulL = pauldron(-1), paulR = pauldron(1);

    function arm(side) {
      var sh = new THREE.Group();
      sh.position.set(0.7 * side, 1.96, 0);
      g.add(sh);
      var up = new THREE.Mesh(K.boxGeo(0.3, 0.6, 0.3), armor2);
      up.position.y = -0.28;
      sh.add(up);
      var elbow = new THREE.Mesh(K.sphereGeo(0.16, 8), trim);
      elbow.position.y = -0.6;
      sh.add(elbow);
      var fore = new THREE.Mesh(K.boxGeo(0.27, 0.5, 0.28), armor);
      fore.position.y = -0.88;
      sh.add(fore);
      var hand = new THREE.Mesh(K.boxGeo(0.28, 0.22, 0.3), darkM);
      hand.position.y = -1.16;
      sh.add(hand);
      return sh;
    }
    var armL = arm(-1), armR = arm(1);

    /* 오른손 대검 — 손에서 위로 뻗은 자세, 휘두를 때 크게 회전 */
    var swordG = new THREE.Group();
    swordG.position.set(0.06, -1.2, 0.1);
    swordG.rotation.z = -0.16;
    swordG.rotation.x = -0.12;
    armR.add(swordG);
    var pommel = new THREE.Mesh(K.sphereGeo(0.1, 8), trim);
    pommel.position.y = -0.42;
    swordG.add(pommel);
    var grip = new THREE.Mesh(K.cylGeo(0.075, 0.075, 0.44, 8), K.mat(0x2a1f14, { rough: 0.8 }));
    grip.position.y = -0.2;
    swordG.add(grip);
    var guard = new THREE.Mesh(K.boxGeo(0.62, 0.1, 0.2), trim);
    guard.position.y = 0.1;
    swordG.add(guard);
    [1, -1].forEach(function (s) {
      var quillon = new THREE.Mesh(K.coneGeo(0.07, 0.26, 4), trim);
      quillon.position.set(0.33 * s, 0.16, 0);
      quillon.rotation.z = -0.9 * s;
      swordG.add(quillon);
    });
    var blade = new THREE.Mesh(K.boxGeo(0.36, 1.64, 0.15), bright);
    blade.position.y = 0.96;
    swordG.add(blade);
    var bladeFuller = new THREE.Mesh(K.boxGeo(0.1, 1.5, 0.17), K.mat(0x8ea4c4, { metal: 0.6, rough: 0.3, emissive: 0x22304a, emi: 0.4 }));
    bladeFuller.position.set(0, 0.96, -0.01);
    swordG.add(bladeFuller);
    var bladeEdge = new THREE.Mesh(K.boxGeo(0.1, 1.56, 0.12), steelEdge);
    bladeEdge.position.set(0.17, 0.96, 0.01);
    swordG.add(bladeEdge);
    var bladeEdge2 = new THREE.Mesh(K.boxGeo(0.1, 1.56, 0.12), steelEdge);
    bladeEdge2.position.set(-0.17, 0.96, 0.01);
    swordG.add(bladeEdge2);
    var bladeTip = new THREE.Mesh(K.coneGeo(0.24, 0.46, 4), bright);
    bladeTip.position.y = 1.99;
    bladeTip.scale.set(1, 1, 0.45);
    swordG.add(bladeTip);
    var rune = new THREE.Mesh(K.boxGeo(0.08, 0.5, 0.19), glowM);
    rune.position.set(0, 0.72, 0.02);
    swordG.add(rune);
    var bladeGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: K.glowTexture('rgba(160,220,255,.8)'), color: glowC,
      transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    bladeGlow.scale.set(0.85, 1.7, 1);
    bladeGlow.position.y = 1.0;
    swordG.add(bladeGlow);

    /* 왼손 방패 */
    var shield = new THREE.Group();
    shield.position.set(0, -1.16, 0.1);
    armL.add(shield);
    var shDisc = new THREE.Mesh(K.cylGeo(0.5, 0.5, 0.1, 16), armor);
    shDisc.rotation.x = Math.PI / 2;
    shield.add(shDisc);
    var shRim = new THREE.Mesh(K.geo('blBossShieldRim', function () { return new THREE.TorusGeometry(0.5, 0.06, 6, 20); }), trim);
    shRim.position.z = 0.01;
    shield.add(shRim);
    var shGem = new THREE.Mesh(K.sphereGeo(0.13, 10), glowM);
    shGem.position.z = 0.07;
    shield.add(shGem);

    /* 머리 · 투구 */
    var head = new THREE.Group();
    head.position.y = 3.24;
    g.add(head);
    var helm = new THREE.Mesh(K.sphereGeo(0.36, 12), armor);
    helm.scale.set(1, 1.02, 1.06);
    head.add(helm);
    var face = new THREE.Mesh(K.boxGeo(0.42, 0.3, 0.16), darkM);
    face.position.set(0, -0.06, 0.28);
    head.add(face);
    var brow = new THREE.Mesh(K.boxGeo(0.5, 0.1, 0.5), trim);
    brow.position.set(0, 0.13, 0.06);
    head.add(brow);
    [1, -1].forEach(function (s2) {
      var cheek = new THREE.Mesh(K.boxGeo(0.12, 0.34, 0.34), armor2);
      cheek.position.set(0.25 * s2, -0.1, 0.14);
      cheek.rotation.z = 0.1 * s2;
      head.add(cheek);
    });
    var noseGuard = new THREE.Mesh(K.boxGeo(0.08, 0.34, 0.1), trim);
    noseGuard.position.set(0, -0.04, 0.37);
    head.add(noseGuard);
    var visor = new THREE.Mesh(K.boxGeo(0.4, 0.09, 0.06), glowM);
    visor.position.set(0, 0.02, 0.36);
    head.add(visor);
    var visorGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: K.glowTexture('rgba(220,245,255,.9)'), color: glowC,
      transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    visorGlow.scale.set(0.85, 0.42, 1);
    visorGlow.position.set(0, 0.02, 0.42);
    head.add(visorGlow);
    var crest = new THREE.Mesh(K.boxGeo(0.08, 0.28, 0.42), trim);
    crest.position.set(0, 0.34, -0.06);
    head.add(crest);
    [1, -1].forEach(function (s) {
      var horn = new THREE.Mesh(K.coneGeo(0.09, 0.66, 5), trim);
      horn.position.set(0.28 * s, 0.2, -0.06);
      horn.rotation.z = 0.45 * s;
      horn.rotation.x = -0.55;
      head.add(horn);
      var horn2 = new THREE.Mesh(K.coneGeo(0.06, 0.4, 5), steelEdge);
      horn2.position.set(0.16 * s, 0.34, 0.02);
      horn2.rotation.z = 0.2 * s;
      horn2.rotation.x = -0.3;
      head.add(horn2);
    });

    /* 망토 (3마디) */
    var cape = new THREE.Group();
    cape.position.set(0, 2.98, -0.36);
    g.add(cape);
    var capeMat = K.mat(odd ? 0xb03a56 : 0x3a5ab0, { rough: 0.85, emissive: 0x2a0810, emi: 0.3, side: THREE.DoubleSide });
    var capeTrim = K.mat(0xf0cc72, { metal: 0.5, rough: 0.35, emissive: 0x3a2a00, emi: 0.4 });
    var capeSegs = [];
    for (var c = 0; c < 3; c++) {
      [-1, 1].forEach(function (s) {
        var cseg = new THREE.Mesh(K.boxGeo(0.44 - c * 0.03, 0.6, 0.06), capeMat);
        cseg.position.set(0.24 * s, -0.3 - c * 0.56, -c * 0.09 - 0.02 * Math.abs(s));
        cseg.rotation.y = 0.12 * s;
        cape.add(cseg);
        capeSegs.push(cseg);
      });
    }
    var capeBar = new THREE.Mesh(K.boxGeo(0.5, 0.08, 0.08), capeTrim);
    capeBar.position.set(0, 0.04, 0.02);
    cape.add(capeBar);

    /* bl2: 보스 실루엣 아웃라인 */
    addOutlineMesh(chest, 1.06, 0x121829);
    addOutlineMesh(helm, 1.08, 0x121829);
    g.userData = {
      torso: torso, head: head, armL: armL, armR: armR, sword: swordG, blade: blade,
      bladeGlow: bladeGlow, shield: shield, core: core, coreGlow: coreGlow, ring: ring,
      eye: visor, eyeGlow: visorGlow, cape: cape, capeSegs: capeSegs,
      legL: legL, legR: legR, glowM: glowM, glowC: glowC, paulL: paulL, paulR: paulR,
      aura: aura, flash: [{ m: belly, mat: belly.material }, { m: chest, mat: chest.material }, { m: helm, mat: helm.material }]
    };
    return g;
  }

  /* ── 게임 정의 ───────────────────────────────── */
  Arcade.register({
    id: 'blade',
    title: '동구 블레이드 서바이벌',
    emoji: '🌀',
    theme: 'action',
    tags: ['서바이벌', '보스전'],
    desc: '넓은 아레나를 누비며 회전 칼날로 몬스터를 베는 서바이벌! 스테이지마다 🔥불검·⚡전기검·🌑암흑검이 해금되고, 대검을 휘두르는 보스와 싸웁니다.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return Arcade.fmtNumber(v) + '개'; },
    controls: 'WASD/←↑↓→ 이동 · 모바일: 화면 드래그 (칼날 자동 회전)',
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
              '<p class="sub">회전 칼날로 몬스터를 베어라! 스테이지를 넘길수록 🔥불검 · ⚡전기검 · 🌑암흑검이 해금됩니다</p>' +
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
              '<div class="bl-flash" id="bl-flash" aria-hidden="true"></div>' +
              '<div class="bl-top">' +
                '<div class="bl-left">' +
                '<div class="bl-bladebox">' +
                  '<span class="em" aria-hidden="true">🌀</span>' +
                  '<span><span class="n" id="bl-bladenum">3</span><span class="u">BLADE</span></span>' +
                  '<span class="bl-exp" aria-hidden="true"><i id="bl-exp"></i></span>' +
                '</div>' +
                '<div class="bl-elems" id="bl-elems">' +
                  '<span class="bl-elem fire" id="bl-elem-fire">🔥 불검</span>' +
                  '<span class="bl-elem bolt" id="bl-elem-bolt">🔒 전기검</span>' +
                  '<span class="bl-elem dark" id="bl-elem-dark">🔒 암흑검</span>' +
                '</div>' +
                '</div>' +
                '<div class="bl-right">' +
                  '<div class="bl-combo" id="bl-combo">COMBO ×0</div>' +
                  '<div class="bl-kills" id="bl-kills">처치 0</div>' +
                  '<div class="bl-buffs"><span class="bl-buff magnet" id="bl-buffmagnet">🧲 자석</span><span class="bl-buff boost" id="bl-buffboost">⚡ 부스트</span></div>' +
                '</div>' +
              '</div>' +
              '<canvas class="bl-minimap" id="bl-minimap" width="308" height="224" aria-label="미니맵"></canvas>' +
              '<div class="bl-noBlades" id="bl-noblades">🗡 칼날이 모두 부서졌어요! 떨어진 칼날 아이템을 주워 재장착!</div>' +
              '<div class="bl-boss" id="bl-bossbar" hidden>' +
                '<span class="lbl">BOSS</span>' +
                '<div class="track"><i id="bl-bossfill"></i></div>' +
              '</div>' +
              '<div class="bl-banner" id="bl-banner" aria-live="polite"></div>' +
              '<div class="bl-unlock" id="bl-unlock" aria-live="polite"></div>' +
              '<div class="bl-pops" id="bl-pops" aria-hidden="true"></div>' +
              '<div class="bl-stick" id="bl-stick" hidden><i id="bl-knob"></i></div>' +
              '<div class="result-overlay" id="bl-overlay" role="dialog" aria-label="게임 결과">' +
                '<h3 id="bl-ovtitle">GAME OVER</h3>' +
                '<p id="bl-ovsub">체력이 모두 떨어졌어요</p>' +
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
              '<div class="bl-gauge"><span class="lbl">이동</span><span class="v" id="bl-move">기본</span></div>' +
              '<div class="bl-gauge"><span class="lbl">자석</span><span class="v" id="bl-magnet">OFF</span></div>' +
              '<div class="bl-gauge"><span class="lbl">최고 칼날</span><span class="v" id="bl-max">0개</span></div>' +
            '</div>' +
            '<p class="bl-hint">PC: <span class="kbd">WASD</span>/<span class="kbd">←↑↓→</span> 이동 · 모바일: 게임 화면을 드래그해 이동 · 🔥불검 → ⚡전기검(2스테이지) → 🌑암흑검(3스테이지) 순서로 해금! 폭발 배럴은 적에게만 피해를 줍니다.</p>' +
          '</div>' +
        '</div>';

      var $ = function (id) { return root.querySelector('#' + id); };
      var wrap = $('bl-wrap');
      var canvas = $('bl-canvas');
      var flashEl = $('bl-flash');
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
      var moveEl = $('bl-move');
      var magnetEl = $('bl-magnet');
      var maxEl = $('bl-max');
      var bossBar = $('bl-bossbar');
      var bossFill = $('bl-bossfill');
      var bannerEl = $('bl-banner');
      var popsEl = $('bl-pops');
      var stick = $('bl-stick');
      var knob = $('bl-knob');
      var buffMagnetEl = $('bl-buffmagnet');
      var buffBoostEl = $('bl-buffboost');
      var noBladesEl = $('bl-noblades');
      var miniCanvas = $('bl-minimap');
      var miniCtx = miniCanvas.getContext('2d');
      var unlockEl = $('bl-unlock');
      var elemChipEls = { fire: $('bl-elem-fire'), bolt: $('bl-elem-bolt'), dark: $('bl-elem-dark') };

      var storedBest = Number(Arcade.storage.get(BEST_KEY, 0)) || 0;
      var storedBestScore = Number(Arcade.storage.get(BEST_SCORE_KEY, 0)) || 0;

      /* ── 렌더러 · 씬 ─────────────────────────── */
      var renderer = K.makeRenderer(canvas, { maxDpr: 1.6 });
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      var scene = new THREE.Scene();
      scene.background = new THREE.Color(0x8fb3d8);
      scene.fog = new THREE.Fog(0xa9c4dd, 55, 150);

      var camera = new THREE.PerspectiveCamera(44, 16 / 9, 0.5, 400);
      camera.position.set(0, 13.5, 20);
      camera.lookAt(0, 1.6, -3);

      scene.add(new THREE.HemisphereLight(0xd9ecff, 0x4a4a34, 0.55));
      var sun = new THREE.DirectionalLight(0xfff0cf, 1.2);
      sun.position.set(-18, 30, 14);
      scene.add(sun);
      var rim = new THREE.DirectionalLight(0x8fd0ff, 0.4);
      rim.position.set(16, 12, -18);
      scene.add(rim);

      /* 하늘 · 원경 */
      var skyTex = K.skyTexture([
        [0, '#1e2f57'], [0.32, '#4d76b4'], [0.58, '#8fb6dd'], [0.78, '#ffcf9a'], [1, '#ff9c6b']
      ]);
      var sky = new THREE.Mesh(K.planeGeo(400, 160),
        new THREE.MeshBasicMaterial({ map: skyTex, depthWrite: false, fog: false }));
      sky.position.set(0, 52, -150);
      scene.add(sky);
      var clouds = [];
      (function () {
        var tex = K.cloudTexture();
        var rnd = K.mulberry(4711);
        for (var i = 0; i < 12; i++) {
          var cl = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.75, depthWrite: false, fog: false }));
          cl.scale.set(30 + rnd() * 24, 12 + rnd() * 8, 1);
          cl.position.set(-120 + rnd() * 240, 40 + rnd() * 22, -120 - rnd() * 26);
          scene.add(cl);
          clouds.push(cl);
        }
      })();

      /* ── 월드 (넓은 사각 아레나) ───────────────── */
      var world = new THREE.Group();
      scene.add(world);

      function stoneTexture() {
        var tex = K.canvasTex(256, 256, function (g) {
          var rnd = K.mulberry(9021);
          g.fillStyle = '#232934';
          g.fillRect(0, 0, 256, 256);
          for (var y = 0; y < 4; y++) {
            for (var x = 0; x < 4; x++) {
              var ox = x * 64, oy = y * 64;
              var v = 0.9 + rnd() * 0.2;
              var gr = g.createLinearGradient(ox, oy, ox + 64, oy + 64);
              gr.addColorStop(0, 'rgb(' + Math.round(98 * v) + ',' + Math.round(106 * v) + ',' + Math.round(126 * v) + ')');
              gr.addColorStop(0.55, 'rgb(' + Math.round(74 * v) + ',' + Math.round(82 * v) + ',' + Math.round(100 * v) + ')');
              gr.addColorStop(1, 'rgb(' + Math.round(54 * v) + ',' + Math.round(61 * v) + ',' + Math.round(78 * v) + ')');
              g.fillStyle = gr;
              g.fillRect(ox + 2, oy + 2, 60, 60);
              /* 베벨 하이라이트(좌상) · 그림자(우하) */
              g.fillStyle = 'rgba(255,255,255,.17)';
              g.fillRect(ox + 3, oy + 3, 58, 3);
              g.fillRect(ox + 3, oy + 3, 3, 58);
              g.fillStyle = 'rgba(8,10,20,.36)';
              g.fillRect(ox + 3, oy + 58, 58, 3);
              g.fillRect(ox + 58, oy + 3, 3, 58);
              for (var s = 0; s < 18; s++) {
                g.fillStyle = 'rgba(255,255,255,' + (0.03 + rnd() * 0.06).toFixed(3) + ')';
                g.fillRect(ox + 4 + rnd() * 54, oy + 4 + rnd() * 54, 2, 2);
                g.fillStyle = 'rgba(0,0,0,' + (0.05 + rnd() * 0.08).toFixed(3) + ')';
                g.fillRect(ox + 4 + rnd() * 54, oy + 4 + rnd() * 54, 1.5, 1.5);
              }
              /* 균열 */
              if (rnd() < 0.55) {
                g.strokeStyle = 'rgba(10,14,26,.52)';
                g.lineWidth = 1.5;
                g.beginPath();
                var cx0 = ox + 8 + rnd() * 44, cy0 = oy + 8 + rnd() * 44;
                g.moveTo(cx0, cy0);
                for (var c = 0; c < 4; c++) { cx0 += (rnd() - 0.5) * 22; cy0 += (rnd() - 0.5) * 22; g.lineTo(cx0, cy0); }
                g.stroke();
                g.strokeStyle = 'rgba(255,255,255,.09)';
                g.lineWidth = 0.8;
                g.stroke();
              }
              /* 이음부 이끼 */
              if (rnd() < 0.3) {
                g.fillStyle = 'rgba(92,152,88,.34)';
                g.beginPath();
                g.arc(ox + 6 + rnd() * 10, oy + 54 - rnd() * 8, 5 + rnd() * 6, 0, Math.PI * 2);
                g.fill();
              }
            }
          }
        });
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        return tex;
      }
      function grassTexture() {
        var tex = K.canvasTex(128, 128, function (g) {
          var rnd = K.mulberry(3311);
          var bg = g.createLinearGradient(0, 0, 128, 128);
          bg.addColorStop(0, '#3d8048');
          bg.addColorStop(0.5, '#337240');
          bg.addColorStop(1, '#2c6639');
          g.fillStyle = bg; g.fillRect(0, 0, 128, 128);
          for (var p = 0; p < 10; p++) {
            g.fillStyle = 'rgba(255,255,255,.045)';
            g.beginPath(); g.arc(rnd() * 128, rnd() * 128, 8 + rnd() * 16, 0, Math.PI * 2); g.fill();
          }
          /* 풀잎 결 */
          for (var i = 0; i < 420; i++) {
            var bx = rnd() * 128, by = rnd() * 128;
            g.strokeStyle = rnd() < 0.5 ? 'rgba(126,198,110,.55)' : 'rgba(26,76,40,.55)';
            g.lineWidth = 1.3;
            g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + (rnd() - 0.5) * 3, by - 3 - rnd() * 4); g.stroke();
          }
          /* 들꽃 */
          for (var j = 0; j < 7; j++) {
            var fx = rnd() * 128, fy = rnd() * 128;
            g.fillStyle = ['rgba(255,240,160,.85)', 'rgba(255,170,200,.8)', 'rgba(190,235,255,.8)'][j % 3];
            g.beginPath(); g.arc(fx, fy, 1.7, 0, Math.PI * 2); g.fill();
          }
        });
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        return tex;
      }
      /* bl2: 아레나 바닥 데칼(문양 · 균열 · 이끼 · 테두리 문양) */
      function floorDecalTexture() {
        return K.canvasTex(1024, 748, function (g) {
          var rnd = K.mulberry(7721);
          var W = 1024, H = 748;
          g.clearRect(0, 0, W, H);
          g.strokeStyle = 'rgba(165,225,255,.34)';
          g.lineWidth = 6;
          g.strokeRect(14, 14, W - 28, H - 28);
          g.strokeStyle = 'rgba(255,222,130,.32)';
          g.lineWidth = 2;
          g.strokeRect(27, 27, W - 54, H - 54);
          /* 네 모서리 문양 */
          [[0, 0, 1, 1], [W, 0, -1, 1], [0, H, 1, -1], [W, H, -1, -1]].forEach(function (c) {
            g.save();
            g.translate(c[0], c[1]);
            g.scale(c[2], c[3]);
            g.strokeStyle = 'rgba(125,243,255,.4)';
            g.lineWidth = 4;
            g.beginPath(); g.arc(72, 72, 64, 0, Math.PI / 2); g.stroke();
            g.beginPath(); g.arc(72, 72, 42, 0, Math.PI / 2); g.stroke();
            g.fillStyle = 'rgba(255,226,122,.34)';
            g.beginPath(); g.moveTo(54, 54); g.lineTo(92, 54); g.lineTo(54, 92); g.closePath(); g.fill();
            g.restore();
          });
          /* 중앙 룬 원 */
          g.save();
          g.translate(W / 2, H / 2);
          g.strokeStyle = 'rgba(125,243,255,.44)';
          g.lineWidth = 5;
          g.beginPath(); g.arc(0, 0, 150, 0, Math.PI * 2); g.stroke();
          g.strokeStyle = 'rgba(255,226,122,.38)';
          g.lineWidth = 3;
          g.beginPath(); g.arc(0, 0, 120, 0, Math.PI * 2); g.stroke();
          for (var ti = 0; ti < 8; ti++) {
            g.save(); g.rotate(ti / 8 * Math.PI * 2);
            g.fillStyle = 'rgba(160,235,255,.36)';
            g.beginPath(); g.moveTo(130, -8); g.lineTo(150, 0); g.lineTo(130, 8); g.closePath(); g.fill();
            g.restore();
          }
          g.restore();
          /* 바닥 균열 */
          for (var ci = 0; ci < 14; ci++) {
            var cx = 80 + rnd() * (W - 160), cy = 80 + rnd() * (H - 160);
            g.strokeStyle = 'rgba(8,12,24,.42)';
            g.lineWidth = 2.2;
            g.beginPath(); g.moveTo(cx, cy);
            for (var cs = 0; cs < 5; cs++) { cx += (rnd() - 0.5) * 60; cy += (rnd() - 0.5) * 60; g.lineTo(cx, cy); }
            g.stroke();
          }
          /* 이끼 · 조약돌 흔적 */
          for (var mi = 0; mi < 26; mi++) {
            var mx = rnd() * W, my = rnd() * H;
            if (Math.abs(mx - W / 2) < 180 && Math.abs(my - H / 2) < 180) continue;
            g.fillStyle = 'rgba(72,140,84,' + (0.12 + rnd() * 0.14).toFixed(2) + ')';
            g.beginPath(); g.ellipse(mx, my, 14 + rnd() * 26, 10 + rnd() * 18, rnd() * 3, 0, Math.PI * 2); g.fill();
          }
          for (var pi = 0; pi < 40; pi++) {
            var px = rnd() * W, py = rnd() * H;
            g.fillStyle = 'rgba(220,230,245,' + (0.1 + rnd() * 0.16).toFixed(2) + ')';
            g.beginPath(); g.arc(px, py, 2 + rnd() * 3, 0, Math.PI * 2); g.fill();
          }
        });
      }

      /* 충돌 장애물 목록: {x,z,r} */
      var pillars = [];
      var barrelDefs = [];
      var trapDefs = [];
      var shrineDefs = [];
      var fireflies = [];

      (function buildWorld() {
        // 바깥 초원
        var gt = grassTexture();
        gt.repeat.set(30, 24);
        var grass = new THREE.Mesh(new THREE.PlaneGeometry(300, 240), new THREE.MeshStandardMaterial({ map: gt, roughness: 1 }));
        grass.rotation.x = -Math.PI / 2;
        grass.position.set(0, -0.06, 0);
        world.add(grass);

        // 아레나 돌바닥
        var st = stoneTexture();
        st.repeat.set(MAP_W / 5.2, MAP_D / 5.2);
        var floor = new THREE.Mesh(new THREE.PlaneGeometry(MAP_W, MAP_D), new THREE.MeshStandardMaterial({ map: st, roughness: 0.92, metalness: 0.05 }));
        floor.rotation.x = -Math.PI / 2;
        floor.position.set(0, 0.005, 0);
        world.add(floor);

        // bl2: 바닥 데칼(룬·균열·이끼·테두리 문양) — 반투명 오버레이
        var decal = new THREE.Mesh(K.geo('blDecal', function () { return new THREE.PlaneGeometry(MAP_W, MAP_D); }),
          new THREE.MeshBasicMaterial({ map: floorDecalTexture(), transparent: true, opacity: 0.92, depthWrite: false }));
        decal.rotation.x = -Math.PI / 2;
        decal.position.set(0, 0.0275, 0);
        decal.renderOrder = -1;
        world.add(decal);

        // 사분면 색 구역 (다채로운 광장 바닥)
        var zones = [[-1, -1, 0x3b6fd8], [1, -1, 0xff9a3c], [-1, 1, 0x34c77a], [1, 1, 0xb05cff]];
        zones.forEach(function (z, zi) {
          var zp = new THREE.Mesh(K.geo('blZone', function () { return new THREE.PlaneGeometry(MAP_W / 2 - 2, MAP_D / 2 - 2); }),
            new THREE.MeshBasicMaterial({ color: z[2], transparent: true, opacity: 0.24, depthWrite: false }));
          zp.rotation.x = -Math.PI / 2;
          zp.position.set(z[0] * (MAP_W / 4), 0.012 + zi * 0.001, z[1] * (MAP_D / 4));
          world.add(zp);
          var rz = new THREE.Mesh(K.geo('blZoneRing', function () { return new THREE.RingGeometry(3.0, 3.4, 36); }),
            new THREE.MeshBasicMaterial({ color: z[2], transparent: true, opacity: 0.45 }));
          rz.rotation.x = -Math.PI / 2;
          rz.position.set(z[0] * 26, 0.02, z[1] * 17);
          world.add(rz);
          var rz2 = new THREE.Mesh(K.geo('blZoneRing2', function () { return new THREE.RingGeometry(1.2, 1.45, 26); }),
            new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 }));
          rz2.rotation.x = -Math.PI / 2;
          rz2.position.set(z[0] * 26, 0.021, z[1] * 17);
          world.add(rz2);
        });

        // 광장 안쪽 꽃밭 · 관상수 (충돌 없는 장식)
        [[-44, -30], [44, -30], [-44, 30], [44, 30], [-44, 20], [44, 20], [-44, -20], [44, -20]].forEach(function (tp, ti) {
          var trunk = new THREE.Mesh(K.cylGeo(0.28, 0.42, 2.4, 7), K.mat(0x5a3e2a, { rough: 0.92 }));
          trunk.position.set(tp[0], 1.2, tp[1]);
          world.add(trunk);
          var cols = [0x2f8a4c, 0x3fa45a, 0x2a7a8c, 0x8a5fd0];
          for (var cb = 0; cb < 3; cb++) {
            var crown = new THREE.Mesh(K.geo('blCrown', function () { return new THREE.IcosahedronGeometry(1.2, 0); }),
              K.mat(cols[(ti + cb) % cols.length], { rough: 0.85, flat: true }));
            crown.position.set(tp[0] + (cb - 1) * 0.8, 2.9 + cb * 0.45, tp[1] + (cb % 2) * 0.5);
            crown.scale.set(1.15, 0.9, 1.15);
            world.add(crown);
          }
          var bed = new THREE.Mesh(K.geo('blBed', function () { return new THREE.CircleGeometry(1.6, 14); }),
            new THREE.MeshBasicMaterial({ color: ti % 2 ? 0x3f8a44 : 0x2f7040, transparent: true, opacity: 0.55 }));
          bed.rotation.x = -Math.PI / 2;
          bed.position.set(tp[0], 0.03, tp[1]);
          world.add(bed);
        });

        // 중앙 광장 문양
        var emblem = new THREE.Mesh(K.geo('blEmblem', function () { return new THREE.RingGeometry(3.4, 3.9, 40); }),
          new THREE.MeshBasicMaterial({ color: 0x7df3ff, transparent: true, opacity: 0.3 }));
        emblem.rotation.x = -Math.PI / 2;
        emblem.position.y = 0.03;
        world.add(emblem);
        var emblem2 = new THREE.Mesh(K.geo('blEmblem2', function () { return new THREE.RingGeometry(1.2, 1.45, 30); }),
          new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.32 }));
        emblem2.rotation.x = -Math.PI / 2;
        emblem2.position.y = 0.03;
        world.add(emblem2);

        // 바닥 타일 장식용 띠 (길 안내 느낌)
        for (var sx = -1; sx <= 1; sx += 2) {
          var strip = new THREE.Mesh(K.geo('blStrip', function () { return new THREE.PlaneGeometry(1.1, MAP_D - 8); }),
            new THREE.MeshBasicMaterial({ color: sx > 0 ? 0x3a7fd8 : 0x9a5cd8, transparent: true, opacity: 0.24 }));
          strip.rotation.x = -Math.PI / 2;
          strip.position.set(sx * 20, 0.02, 0);
          world.add(strip);
        }
        for (var sz = -1; sz <= 1; sz += 2) {
          var strip2 = new THREE.Mesh(K.geo('blStrip2', function () { return new THREE.PlaneGeometry(MAP_W - 8, 1.1); }),
            new THREE.MeshBasicMaterial({ color: sz > 0 ? 0xffa04a : 0x3ad88e, transparent: true, opacity: 0.24 }));
          strip2.rotation.x = -Math.PI / 2;
          strip2.position.set(0, 0.02, sz * 15);
          world.add(strip2);
        }

        // 경계 성벽 (사각)
        var wallH = 5.4, wallT = 1.4;
        var segW = 4.2;
        var wallM = [K.mat(0x6b7488, { rough: 0.95, flat: true }), K.mat(0x5d6679, { rough: 0.95, flat: true })];
        var merM = K.mat(0x78819a, { rough: 0.95, flat: true });
        var nX = Math.round(MAP_W / segW), nZ = Math.round(MAP_D / segW);
        function addWallBox(x, z, w, d, rotY, idx) {
          var seg = new THREE.Mesh(K.boxGeo(w, wallH, d), wallM[idx % 2]);
          seg.position.set(x, wallH / 2, z);
          seg.rotation.y = rotY;
          world.add(seg);
          var merlon = new THREE.Mesh(K.boxGeo(w * 0.34, 1.1, d + 0.1), merM);
          merlon.position.set(x, wallH + 0.5, z);
          merlon.rotation.y = rotY;
          world.add(merlon);
          if (idx % 3 === 0) {
            var banner = new THREE.Mesh(K.boxGeo(w * 0.3, 2.4, 0.12), K.mat(idx % 6 === 0 ? 0xe8365d : 0xffc83d, { rough: 0.85 }));
            banner.position.set(x, wallH - 1.4, z);
            banner.rotation.y = rotY;
            banner.translateZ(d / 2 + 0.1);
            world.add(banner);
          }
        }
        for (var ix = 0; ix < nX; ix++) {
          var x = MAP.x0 + (ix + 0.5) * (MAP_W / nX);
          addWallBox(x, MAP.z0 - wallT / 2, MAP_W / nX, wallT, 0, ix);
          addWallBox(x, MAP.z1 + wallT / 2, MAP_W / nX, wallT, 0, ix + 1);
        }
        for (var iz = 0; iz < nZ; iz++) {
          var z = MAP.z0 + (iz + 0.5) * (MAP_D / nZ);
          addWallBox(MAP.x0 - wallT / 2, z, wallT, MAP_D / nZ, 0, iz);
          addWallBox(MAP.x1 + wallT / 2, z, wallT, MAP_D / nZ, 0, iz + 1);
        }
        // 모서리 망루 4개
        [[MAP.x0, MAP.z0], [MAP.x1, MAP.z0], [MAP.x0, MAP.z1], [MAP.x1, MAP.z1]].forEach(function (c, i) {
          var tower = new THREE.Mesh(K.cylGeo(2.6, 3.0, 9.5, 10), K.mat(0x6f788d, { rough: 0.95 }));
          tower.position.set(c[0], 4.75, c[1]);
          world.add(tower);
          var roof = new THREE.Mesh(K.coneGeo(3.6, 3.4, 10), K.mat(i % 2 ? 0x39425f : 0x5b2f45, { rough: 0.85, flat: true }));
          roof.position.set(c[0], 11.1, c[1]);
          world.add(roof);
          var flag = new THREE.Mesh(K.boxGeo(1.5, 0.7, 0.08), K.mat(0xe8365d, { rough: 0.8 }));
          flag.position.set(c[0] + 0.8, 12.7, c[1]);
          world.add(flag);
        });
        // 성문 2개 (북·남 중앙)
        [MAP.z0, MAP.z1].forEach(function (gz, gi) {
          var gate = new THREE.Mesh(K.boxGeo(6.4, 6.8, 1.8), K.mat(0x4b3a2e, { rough: 0.9 }));
          gate.position.set(0, 3.4, gz + (gi ? 1.1 : -1.1));
          world.add(gate);
          var arch = new THREE.Mesh(K.geo('blArch', function () { return new THREE.TorusGeometry(2.5, 0.4, 6, 18, Math.PI); }), K.mat(0x9aa3ba, { rough: 0.8 }));
          arch.position.set(0, 3.0, gz + (gi ? 2.05 : -2.05));
          world.add(arch);
        });

        // 기둥 장애물 (12개, 중앙/사분면 배치)
        var pillarSpots = [
          [-26, -14], [26, -14], [-26, 14], [26, 14],
          [-38, -24], [38, -24], [-38, 24], [38, 24],
          [-10, -20], [10, -20], [-10, 20], [10, 20]
        ];
        pillarSpots.forEach(function (p) {
          pillars.push({ x: p[0], z: p[1], r: 0.85 });
          var col = new THREE.Mesh(K.cylGeo(0.62, 0.74, 3.4, 10), K.mat(0x8a877e, { rough: 0.95, flat: true }));
          col.position.set(p[0], 1.7, p[1]);
          world.add(col);
          var base = new THREE.Mesh(K.boxGeo(1.7, 0.36, 1.7), K.mat(0x6f6d66, { rough: 1, flat: true }));
          base.position.set(p[0], 0.18, p[1]);
          world.add(base);
          var top = new THREE.Mesh(K.boxGeo(1.5, 0.32, 1.5), K.mat(0x96938a, { rough: 0.9, flat: true }));
          top.position.set(p[0], 3.56, p[1]);
          world.add(top);
        });

        // 중앙 분수/기념비
        pillars.push({ x: 0, z: 0, r: 1.25 });
        var monBase = new THREE.Mesh(K.cylGeo(1.7, 2.1, 0.9, 12), K.mat(0x7d8298, { rough: 0.85 }));
        monBase.position.set(0, 0.45, 0);
        world.add(monBase);
        var monPool = new THREE.Mesh(K.cylGeo(1.5, 1.5, 0.16, 16), new THREE.MeshBasicMaterial({ color: 0x5fe6ff, transparent: true, opacity: 0.7 }));
        monPool.position.set(0, 0.92, 0);
        world.add(monPool);
        var monObel = new THREE.Mesh(K.boxGeo(0.7, 3.4, 0.7), K.mat(0x9aa3ba, { rough: 0.8 }));
        monObel.position.set(0, 2.5, 0);
        world.add(monObel);
        var monGem = new THREE.Mesh(K.geo('blMonGem', function () { return new THREE.OctahedronGeometry(0.5, 0); }), K.mat(0x7df3ff, { basic: true }));
        monGem.position.set(0, 4.8, 0);
        world.add(monGem);
        world.userData.monGem = monGem;

        // 횃불 16개 (벽 안쪽)
        var flameMat = K.mat(0xffb15a, { basic: true });
        for (var t = 0; t < 16; t++) {
          var tx, tz;
          if (t < 4) { tx = -46 + t * 30.6; tz = MAP.z0 + 1.4; }
          else if (t < 8) { tx = -46 + (t - 4) * 30.6; tz = MAP.z1 - 1.4; }
          else if (t < 12) { tx = MAP.x0 + 1.4; tz = -30 + (t - 8) * 20; }
          else { tx = MAP.x1 - 1.4; tz = -30 + (t - 12) * 20; }
          var pole = new THREE.Mesh(K.cylGeo(0.1, 0.13, 2.8, 6), K.mat(0x4a3a2a, { rough: 0.9 }));
          pole.position.set(tx, 1.4, tz);
          world.add(pole);
          var flame = new THREE.Mesh(K.sphereGeo(0.28, 10), flameMat);
          flame.position.set(tx, 2.95, tz);
          world.add(flame);
          var glow = new THREE.Sprite(new THREE.SpriteMaterial({
            map: K.glowTexture('rgba(255,190,110,.95)'), color: 0xffc07a,
            transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false
          }));
          glow.scale.set(3.0, 3.0, 1);
          glow.position.set(tx, 2.95, tz);
          world.add(glow);
        }

        // 나무 · 바위 (성벽 밖 + 안쪽 코너)
        var rnd = K.mulberry(1717);
        for (var b = 0; b < 46; b++) {
          var ba = rnd() * TAU;
          var br = 1 + rnd() * 18;
          var bx = Math.cos(ba) * (MAP_W / 2 + br), bz = Math.sin(ba) * (MAP_D / 2 + br);
          if (Math.abs(bx) < MAP_W / 2 + 1 && Math.abs(bz) < MAP_D / 2 + 1) continue;
          if (rnd() < 0.55) {
            var trunk = new THREE.Mesh(K.cylGeo(0.28, 0.4, 2.2, 6), K.mat(0x5a3e2a, { rough: 0.95 }));
            trunk.position.set(bx, 1.1, bz);
            world.add(trunk);
            var crown = new THREE.Mesh(K.coneGeo(1.5 + rnd(), 2.8 + rnd() * 1.2, 7), K.mat(rnd() < 0.5 ? 0x2f6b3a : 0x3c7d44, { rough: 0.95, flat: true }));
            crown.position.set(bx, 3.5, bz);
            world.add(crown);
          } else {
            var rock = new THREE.Mesh(K.geo('blRock' + (b % 3), function () { return new THREE.IcosahedronGeometry(0.7, 0); }), K.mat(0x7a7f8f, { rough: 1, flat: true }));
            rock.position.set(bx, 0.25, bz);
            rock.scale.set(0.7 + rnd() * 0.9, 0.5 + rnd() * 0.6, 0.7 + rnd() * 0.9);
            world.add(rock);
          }
        }
        // 안쪽 풀·꽃 장식 (충돌 없는 작은 장식)
        for (var d = 0; d < 60; d++) {
          var dx = rand(MAP.x0 + 3, MAP.x1 - 3), dz = rand(MAP.z0 + 3, MAP.z1 - 3);
          var tuft = new THREE.Mesh(K.coneGeo(0.18, 0.5, 4), K.mat(d % 3 ? 0x4f9a54 : (d % 2 ? 0xff8fb8 : 0xffe27a), { rough: 0.9 }));
          tuft.position.set(dx, 0.25, dz);
          world.add(tuft);
        }

        /* bl2: 바닥 테두리 석재 커프 · 석등 · 꽃 군락 · 조약돌 · 반딧불 */
        var kerbM = K.mat(0x9aa5bd, { rough: 0.85, flat: true });
        [[0, MAP.z0 + 0.55, MAP_W, 0.55], [0, MAP.z1 - 0.55, MAP_W, 0.55],
         [MAP.x0 + 0.55, 0, 0.55, MAP_D], [MAP.x1 - 0.55, 0, 0.55, MAP_D]].forEach(function (k) {
          var kb = new THREE.Mesh(K.boxGeo(k[2], 0.14, k[3]), kerbM);
          kb.position.set(k[0], 0.07, k[1]);
          world.add(kb);
        });
        [[-48.6, -34.2], [48.6, -34.2], [-48.6, 34.2], [48.6, 34.2]].forEach(function (lp, li) {
          var sbase = new THREE.Mesh(K.cylGeo(0.5, 0.62, 0.3, 8), K.mat(0x7c849a, { rough: 0.9, flat: true }));
          sbase.position.set(lp[0], 0.15, lp[1]); world.add(sbase);
          var spost = new THREE.Mesh(K.cylGeo(0.16, 0.2, 1.3, 8), K.mat(0x6c758c, { rough: 0.9 }));
          spost.position.set(lp[0], 0.95, lp[1]); world.add(spost);
          var slam = new THREE.Mesh(K.sphereGeo(0.34, 10), K.mat(li % 2 ? 0xffd98a : 0x9ff2ff, { basic: true }));
          slam.position.set(lp[0], 1.85, lp[1]); world.add(slam);
          var lglow = new THREE.Sprite(new THREE.SpriteMaterial({
            map: K.glowTexture(li % 2 ? 'rgba(255,210,130,.9)' : 'rgba(130,235,255,.9)'), color: li % 2 ? 0xffc06a : 0x7de8ff,
            transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false
          }));
          lglow.scale.set(2.6, 2.6, 1); lglow.position.set(lp[0], 1.85, lp[1]); world.add(lglow);
        });
        var prnd = K.mulberry(5150);
        for (var fc = 0; fc < 14; fc++) {
          var fx0, fz0;
          if (fc < 8) { fx0 = (fc % 2 ? 1 : -1) * (MAP_W / 2 - 3 - prnd() * 5); fz0 = (prnd() * 2 - 1) * (MAP_D / 2 - 4); }
          else { fx0 = (prnd() * 2 - 1) * (MAP_W / 2 - 6); fz0 = (fc % 2 ? 1 : -1) * (MAP_D / 2 - 2.5 - prnd() * 3); }
          for (var fb = 0; fb < 5; fb++) {
            var fcol = [0xff7fa8, 0xffe27a, 0x8fe8ff, 0xcda8ff, 0xffffff][(fc + fb) % 5];
            var bud = new THREE.Mesh(K.sphereGeo(0.14, 6), K.mat(fcol, { basic: true }));
            bud.position.set(fx0 + (prnd() - 0.5) * 2.2, 0.16, fz0 + (prnd() - 0.5) * 2.2);
            world.add(bud);
          }
          var leaf = new THREE.Mesh(K.coneGeo(0.26, 0.42, 5), K.mat(0x3f8a4f, { rough: 0.9 }));
          leaf.position.set(fx0, 0.2, fz0); world.add(leaf);
        }
        for (var pb = 0; pb < 26; pb++) {
          var px0 = (prnd() * 2 - 1) * (MAP_W / 2 - 2), pz0 = (prnd() * 2 - 1) * (MAP_D / 2 - 2);
          var peb = new THREE.Mesh(K.sphereGeo(0.22, 6), K.mat(pb % 2 ? 0x8e97aa : 0x6f788c, { rough: 1, flat: true }));
          peb.position.set(px0, 0.08, pz0);
          peb.scale.set(1 + prnd() * 0.7, 0.42, 1 + prnd() * 0.5);
          world.add(peb);
        }
        var flyTex = K.glowTexture('rgba(220,255,170,.95)');
        for (var ff = 0; ff < 12; ff++) {
          var fs = new THREE.Sprite(new THREE.SpriteMaterial({ map: flyTex, color: ff % 3 === 0 ? 0x9ff2ff : 0xe6ff9a, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
          fs.scale.set(0.55, 0.55, 1);
          var fa = (ff / 12) * TAU;
          fs.position.set(Math.cos(fa) * (18 + prnd() * 22), 1.2 + prnd() * 1.4, Math.sin(fa) * (14 + prnd() * 14));
          world.add(fs);
          fireflies.push({ s: fs, bx: fs.position.x, bz: fs.position.z, by: fs.position.y, ph: prnd() * TAU, sp: 0.25 + prnd() * 0.35 });
        }
      })();

      /* ── 폭발 배럴 ─────────────────────────────── */
      var barrels = [];
      function buildBarrel(x, z) {
        var g = new THREE.Group();
        addShadow(g, 0.68);
        var body = new THREE.Mesh(K.cylGeo(0.52, 0.52, 1.25, 12), K.mat(0xc0392b, { rough: 0.55, metal: 0.2, emissive: 0x3a0c08, emi: 0.35 }));
        body.position.y = 0.63;
        g.add(body);
        [0.28, 0.98].forEach(function (yy) {
          var band = new THREE.Mesh(K.geo('blBarrelBand', function () { return new THREE.TorusGeometry(0.54, 0.06, 5, 14); }), K.mat(0xffc83d, { metal: 0.6, rough: 0.3, emissive: 0x4a3300, emi: 0.4 }));
          band.rotation.x = Math.PI / 2;
          band.position.y = yy;
          g.add(band);
        });
        var cap = new THREE.Mesh(K.cylGeo(0.4, 0.4, 0.1, 12), K.mat(0x8a2a20, { rough: 0.6 }));
        cap.position.y = 1.28;
        g.add(cap);
        var fuse = new THREE.Mesh(K.boxGeo(0.1, 0.34, 0.1), K.mat(0x2a2a30));
        fuse.position.set(0.12, 1.46, 0.05);
        fuse.rotation.z = 0.3;
        g.add(fuse);
        var spark = new THREE.Mesh(K.sphereGeo(0.11, 6), K.mat(0xffe27a, { basic: true }));
        spark.position.set(0.2, 1.64, 0.05);
        g.add(spark);
        var glow = new THREE.Sprite(new THREE.SpriteMaterial({
          map: K.glowTexture('rgba(255,140,60,.95)'), color: 0xff8a3c,
          transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false
        }));
        glow.scale.set(1.6, 1.6, 1);
        glow.position.set(0.2, 1.64, 0.05);
        g.add(glow);
        g.position.set(x, 0, z);
        world.add(g);
        return g;
      }
      (function placeBarrels() {
        var spots = [
          [-14, -10], [14, -10], [-14, 10], [14, 10],
          [-32, 0], [32, 0], [0, -24], [0, 24],
          [-22, -26], [22, -26], [-22, 26], [22, 26],
          [-42, -9], [42, -9], [-42, 9], [42, 9],
          [-6, 30], [6, -30]
        ];
        spots.forEach(function (s) {
          var mesh = buildBarrel(s[0], s[1]);
          barrels.push({ x: s[0], z: s[1], r: 0.62, mesh: mesh, fuse: -1, alive: true, spark: mesh.children[mesh.children.length - 2], glow: mesh.children[mesh.children.length - 1] });
        });
      })();

      /* ── 가시 함정 ─────────────────────────────── */
      var traps = [];
      function buildTrap(x, z, phase) {
        var g = new THREE.Group();
        var plate = new THREE.Mesh(K.boxGeo(2.0, 0.1, 2.0), K.mat(0x3a3f52, { metal: 0.5, rough: 0.5 }));
        plate.position.y = 0.05;
        g.add(plate);
        var rim = new THREE.Mesh(K.boxGeo(2.16, 0.06, 2.16), K.mat(0x6b7288, { metal: 0.6, rough: 0.4 }));
        rim.position.y = 0.03;
        g.add(rim);
        var spikes = new THREE.Group();
        for (var i = 0; i < 3; i++) {
          for (var j = 0; j < 3; j++) {
            var sp = new THREE.Mesh(K.coneGeo(0.16, 0.8, 5), K.mat(0xd6e4ff, { metal: 0.85, rough: 0.22, emissive: 0x30405a, emi: 0.3 }));
            sp.position.set(-0.58 + i * 0.58, 0.4, -0.58 + j * 0.58);
            spikes.add(sp);
          }
        }
        spikes.position.y = -0.75;
        g.add(spikes);
        var warn = new THREE.Mesh(K.boxGeo(2.0, 0.03, 2.0), new THREE.MeshBasicMaterial({ color: 0xff3b3b, transparent: true, opacity: 0 }));
        warn.position.y = 0.12;
        g.add(warn);
        g.position.set(x, 0, z);
        world.add(g);
        return { x: x, z: z, r: 1.0, mesh: g, spikes: spikes, warn: warn, t: phase, state: 'idle' };
      }
      (function placeTraps() {
        var spots = [[-20, -6], [20, -6], [-20, 6], [20, 6], [-8, -28], [8, 28], [-40, 20], [40, -20], [-34, -18], [34, 18]];
        spots.forEach(function (s, i) { traps.push(buildTrap(s[0], s[1], i * 0.45)); });
      })();

      /* ── 검의 제단 (칼날 보급) ─────────────────── */
      var shrines = [];
      function buildShrine(x, z) {
        var g = new THREE.Group();
        addShadow(g, 1.32);
        var base = new THREE.Mesh(K.cylGeo(1.1, 1.3, 0.34, 10), K.mat(0x7d8298, { rough: 0.85 }));
        base.position.y = 0.17;
        g.add(base);
        var ring = new THREE.Mesh(K.geo('blShrineRing', function () { return new THREE.TorusGeometry(1.0, 0.08, 6, 22); }),
          new THREE.MeshBasicMaterial({ color: 0x7df3ff, transparent: true, opacity: 0.85 }));
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.42;
        g.add(ring);
        var blade = buildBlade();
        blade.scale.setScalar(1.45);
        blade.position.y = 1.25;
        g.add(blade);
        var beam = new THREE.Mesh(K.geo('blBeam', function () { return new THREE.CylinderGeometry(0.22, 0.5, 8, 10, 1, true); }),
          new THREE.MeshBasicMaterial({ color: 0x7df3ff, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }));
        beam.position.y = 4.4;
        g.add(beam);
        g.position.set(x, 0, z);
        world.add(g);
        return { x: x, z: z, mesh: g, blade: blade, beam: beam, t: rand(0, TAU), cd: 0 };
      }
      [[-40, 0], [40, 0], [0, 32], [0, -32]].forEach(function (s) { shrines.push(buildShrine(s[0], s[1])); });

      /* ── 상태 ───────────────────────────────── */
      var state = null;
      var keys = { up: false, down: false, left: false, right: false };
      var joy = { active: false, id: -1, ox: 0, oy: 0, x: 0, y: 0 };
      var ac = new AbortController();
      var destroyed = false;
      var rafId = 0;
      var lastTs = 0;
      var camShake = 0;
      var shakeBX = 0, shakeBZ = 0;
      var camX = 0, camZ = 0;
      function addShake(power, dx, dz) {
        camShake = Math.min(0.95, Math.max(camShake, power));
        if (dx || dz) {
          var sl = Math.sqrt(dx * dx + dz * dz) || 1;
          shakeBX = dx / sl; shakeBZ = dz / sl;
        }
      }

      var hero = buildHero();
      hero.scale.setScalar(1.55);
      scene.add(hero);

      var fx = K.makeParticles(scene, { max: 320 });
      var enemies = [];
      var pickups = [];
      var shocks = [];
      var bladeMeshes = [];
      var bladeAge = [];
      var bladePos = [];
      var bolts = [];
      var arcs = [];
      var bossWhiteM = K.mat(0xffffff, { basic: true });
      var pool = { slime: [], goblin: [], spike: [], shield: [], saw: [] };

      /* bl2: 타격감 이펙트 풀 (충격파 링 · 스파크 · 잔상 · 경험치 모트 · 칼날 궤적) */
      var rings = [], ringPool = [];
      var sparks = [], sparkPool = [];
      var heroGhosts = [], ghostPool = [];
      var expMotes = [], motePool = [];
      var bladeTrails = [];
      var _hq = new THREE.Quaternion();
      var _pv = new THREE.Vector3();
      var flashTimer = 0;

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

      // 칼날 아이템 빛기둥 (재사용)
      var beamGeo = K.geo('blDropBeam', function () { return new THREE.CylinderGeometry(0.1, 0.32, 5.5, 8, 1, true); });

      function newState() {
        return {
          status: 'playing', time: 0, phase: 'wave',
          score: 0, kills: 0, combo: 0, comboT: 0,
          stage: 1, wave: 0, waveT: 0, waveIdle: 0, clearT: 0,
          hp: 3, invuln: 1.2,
          blades: 3, bestBlades: 0, exp: 0, expNeed: TUNE.expBase,
          radLv: 1, spdLv: 1,
          magnetT: 0, boostT: 0, noneBladeT: 0, noneBladeWarned: false,
          orbit: 0, boss: null,
          player: { x: 0, z: 6, vx: 0, vz: 0, face: Math.PI, walk: 0 },
          queue: [], bannerT: 0, banner: null,
          barrelsBroken: 0, parries: 0,
          elems: ['fire'], unlockT: -1,
          hitstop: 0, ghostT: 0, dustT: 0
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

      function popText(text, color, atX, atZ, cls) {
        var el = document.createElement('div');
        el.className = 'bl-pop' + (cls ? ' ' + cls : '');
        el.textContent = text;
        el.style.color = color || '#ffe27a';
        if (atX !== undefined && state) {
          // 월드 좌표 → 카메라 투영(퍼센트)
          _pv.set(atX, 1.1, atZ).project(camera);
          if (_pv.z > 1 || _pv.x < -1.12 || _pv.x > 1.12 || _pv.y < -1.12 || _pv.y > 1.12) return;
          var lx = clamp((_pv.x * 0.5 + 0.5) * 100, 8, 92);
          var ly = clamp((-_pv.y * 0.5 + 0.5) * 100, 10, 90);
          el.style.left = lx.toFixed(1) + '%';
          el.style.top = ly.toFixed(1) + '%';
        } else {
          el.style.left = (30 + Math.random() * 40) + '%';
          el.style.top = (48 + Math.random() * 16) + '%';
        }
        while (popsEl.children.length >= 26) popsEl.removeChild(popsEl.firstChild);
        popsEl.appendChild(el);
        window.setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, (cls === 'crit' || cls === 'combo') ? 980 : 840);
      }

      /* ── bl2: 타격감 이펙트 헬퍼 ─────────────── */
      function flashScreen(color, holdMs) {
        if (!flashEl) return;
        flashEl.style.background = color || 'rgba(255,60,90,.55)';
        flashEl.classList.add('on');
        try { window.clearTimeout(flashTimer); } catch (e) {}
        flashTimer = window.setTimeout(function () { flashEl.classList.remove('on'); }, holdMs || 70);
      }
      function spawnRingFx(x, z, color, maxR, life) {
        var m = ringPool.pop();
        if (!m) {
          m = new THREE.Mesh(K.geo('blRingFx', function () { return new THREE.RingGeometry(0.78, 1.0, 30); }),
            new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
          m.rotation.x = -Math.PI / 2;
          scene.add(m);
        }
        m.material.color.setHex(color);
        m.material.opacity = 0.85;
        m.position.set(x, 0.13, z);
        m.scale.set(0.4, 0.4, 1);
        m.visible = true;
        rings.push({ mesh: m, t: 0, life: life || 0.35, maxR: maxR || 2 });
      }
      function spawnSparkFx(x, y, z, color, size) {
        var s = sparkPool.pop();
        if (!s) {
          s = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTexture(), color: 0xffffff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false }));
          scene.add(s);
        }
        s.material.color.setHex(color);
        s.material.opacity = 0.95;
        s.position.set(x, y, z);
        s.scale.setScalar(size * 0.6);
        s.visible = true;
        sparks.push({ spr: s, t: 0, life: 0.2, size: size });
      }
      function spawnHeroGhost(x, z, faceY, amp) {
        var s = ghostPool.pop();
        if (!s) {
          s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ghostTexture(), color: 0x8fe8ff, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }));
          scene.add(s);
        }
        s.position.set(x, 1.15, z);
        s.scale.set(1.35, 2.0, 1);
        s.material.opacity = 0.34 * (0.6 + (amp || 0.6) * 0.4);
        s.visible = true;
        heroGhosts.push({ spr: s, t: 0, life: 0.3 });
      }
      function spawnExpMote(x, z, n) {
        for (var i = 0; i < (n || 1); i++) {
          var s = motePool.pop();
          if (!s) {
            s = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTexture(), color: 0x9ff6ff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
            s.userData = { t: 0, spd: 11 };
            scene.add(s);
          }
          s.position.set(x + rand(-0.35, 0.35), 0.9 + rand(0, 0.3), z + rand(-0.35, 0.35));
          s.scale.set(0.42, 0.42, 1);
          s.material.opacity = 0.95;
          s.visible = true;
          s.userData.t = 0;
          s.userData.spd = rand(10, 14);
          expMotes.push(s);
        }
      }
      function ensureBladeTrails() {
        if (bladeTrails.length) return;
        for (var i = 0; i < MAX_BLADES * 2; i++) {
          var mat = new THREE.SpriteMaterial({ map: streakTexture(), color: 0x9ff6ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
          var spr = new THREE.Sprite(mat);
          spr.visible = false;
          scene.add(spr);
          bladeTrails.push({ spr: spr, mat: mat });
        }
      }
      function updateFx2(dt) {
        var st = state;
        var i;
        for (i = rings.length - 1; i >= 0; i--) {
          var r = rings[i]; r.t += dt;
          var k = clamp(r.t / r.life, 0, 1);
          var rad = 0.4 + (r.maxR - 0.4) * (1 - Math.pow(1 - k, 2));
          r.mesh.scale.set(rad, rad, 1);
          r.mesh.material.opacity = 0.85 * (1 - k);
          if (k >= 1) { r.mesh.visible = false; ringPool.push(r.mesh); rings.splice(i, 1); }
        }
        for (i = sparks.length - 1; i >= 0; i--) {
          var sp = sparks[i]; sp.t += dt;
          var sk = clamp(sp.t / sp.life, 0, 1);
          var scl = sp.size * (0.55 + sk * 1.05);
          sp.spr.scale.set(scl, scl, 1);
          sp.spr.material.opacity = 0.95 * (1 - sk);
          if (sk >= 1) { sp.spr.visible = false; sparkPool.push(sp.spr); sparks.splice(i, 1); }
        }
        for (i = heroGhosts.length - 1; i >= 0; i--) {
          var g2 = heroGhosts[i]; g2.t += dt;
          var gk = clamp(g2.t / g2.life, 0, 1);
          g2.spr.material.opacity = 0.34 * (1 - gk);
          g2.spr.scale.set(1.35 + gk * 0.25, 2.0, 1);
          if (gk >= 1) { g2.spr.visible = false; ghostPool.push(g2.spr); heroGhosts.splice(i, 1); }
        }
        var p = st.player;
        for (i = expMotes.length - 1; i >= 0; i--) {
          var m = expMotes[i]; m.userData.t += dt;
          var dx = p.x - m.position.x, dz = p.z - m.position.z;
          var dd = Math.sqrt(dx * dx + dz * dz) || 0.001;
          var step = m.userData.spd * dt;
          if (dd <= step + 0.45 || m.userData.t > 0.9) {
            m.visible = false; motePool.push(m); expMotes.splice(i, 1); continue;
          }
          m.position.x += dx / dd * step;
          m.position.z += dz / dd * step;
          m.position.y = lerp(m.position.y, 1.1, 0.18);
          if (Math.random() < dt * 26) fx.burst(m.position.x, m.position.y, m.position.z, 0x9ff6ff, 1, 0.6, { gravity: 0, life: 0.3, max: 0.14 });
        }
      }

      /* ── 칼날 ───────────────────────────────── */
      function orbitRadius() {
        return TUNE.bladeBaseR + (Math.max(1, state.blades) - 1) * TUNE.bladeGrowR + (state.radLv - 1) * 0.55;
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
      function gainBlade(n, quiet) {
        var st = state;
        for (var i = 0; i < n; i++) {
          if (st.blades >= MAX_BLADES) {
            st.score += 40;
            continue;
          }
          st.blades += 1;
          var m = buildBlade(st.elems[(st.blades - 1) % st.elems.length]);
          m.scale.setScalar(0.15);
          scene.add(m);
          bladeMeshes.push(m);
          bladeAge.push(0);
          fx.burst(st.player.x, 1.1, st.player.z, 0x9ff6ff, 6, 4.5, { gravity: 2, life: 0.7 });
        }
        recordBest();
        if (!quiet) popText('+1 칼날', '#9ff6ff', st.player.x, st.player.z);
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
          // 부서진 칼날 조각이 근처에 떨어져 회수 가능하게 (과하지 않게 일정 확률)
          if (st.blades === 0 || Math.random() < 0.28) {
            var a = rand(0, TAU), r = rand(1.6, 3.4);
            spawnPickup('blade', clamp(bx + Math.cos(a) * r, MAP.x0 + 2, MAP.x1 - 2), clamp(bz + Math.sin(a) * r, MAP.z0 + 2, MAP.z1 - 2));
          }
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
          var ty0 = m.userData.type;
          var bobH = ty0 === 'dark' ? 1.08 : 1.02;
          m.position.set(x, bobH + Math.sin(st.time * 4.2 + i * 1.7) * 0.05, z);
          m.rotation.set(0.1, -ang, 0);
          var bs = m.userData.bscale || 1.32;
          if (bladeAge[i] < 1) {
            bladeAge[i] = Math.min(1, bladeAge[i] + dt * 6);
            m.scale.setScalar((0.15 + 0.85 * bladeAge[i]) * bs);
          } else if (Math.abs(m.scale.x - bs) > 0.001) {
            m.scale.setScalar(bs);
          }
          bladePos[i * 2] = x;
          bladePos[i * 2 + 1] = z;
          if (m.userData.glint) m.userData.glint.material.opacity = 0.3 + 0.3 * Math.abs(Math.sin(st.time * 7 + i * 1.9));
        }
        /* bl2: 칼날 모션 궤적(코멧 스트리크 2겹) */
        ensureBladeTrails();
        for (var ti = 0; ti < bladeTrails.length; ti++) {
          var tr = bladeTrails[ti];
          var bi2 = ti < MAX_BLADES ? ti : ti - MAX_BLADES;
          if (bi2 < n) {
            var tmes = bladeMeshes[bi2];
            var tty = (tmes.userData && tmes.userData.type) || 'steel';
            var tLk = BLADE_LOOK[tty] || BLADE_LOOK.steel;
            var lag = ti < MAX_BLADES ? 0.34 : 0.64;
            var tAng = st.orbit + (bi2 / n) * TAU - lag;
            tr.spr.visible = true;
            tr.mat.color.setHex(tLk.gc);
            tr.spr.position.set(st.player.x + Math.cos(tAng) * R, 0.92, st.player.z + Math.sin(tAng) * R);
            tr.mat.rotation = Math.PI * 1.5 - tAng;
            tr.mat.opacity = ti < MAX_BLADES ? (0.4 + 0.08 * Math.sin(st.time * 8 + bi2)) : 0.2;
            tr.spr.scale.set(ti < MAX_BLADES ? 1.35 : 0.95, ti < MAX_BLADES ? 0.46 : 0.34, 1);
          } else {
            tr.spr.visible = false;
          }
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
        restoreFlashMesh(g, null);
        if (g.userData && g.userData.hpBar) g.userData.hpBar.grp.visible = false;
        if (g.userData) g.userData.flashing = false;
        scene.add(g);
        var ehp = enemyHp(def);
        var e = {
          kind: kind, def: def, x: x, z: z, r: def.r,
          hp: ehp, maxHp: ehp, mesh: g, t: rand(0, 4),
          hitT: 0, breakT: -9, bcd: [], dead: false,
          flashing: false, lastPop: -9
        };
        enemies.push(e);
        return e;
      }
      function spawnAround(kind, minR, maxR) {
        var p = state.player;
        for (var tries = 0; tries < 12; tries++) {
          var a = rand(0, TAU);
          var r = rand(minR || 17, maxR || 24);
          var x = clamp(p.x + Math.cos(a) * r, MAP.x0 + 2.5, MAP.x1 - 2.5);
          var z = clamp(p.z + Math.sin(a) * r, MAP.z0 + 2.5, MAP.z1 - 2.5);
          if (d2(x, z, p.x, p.z) < 12 * 12) continue;
          if (blockedAt(x, z, 0.9)) continue;
          return spawnEnemy(kind, x, z);
        }
        return spawnEnemy(kind, clamp(p.x + 18, MAP.x0 + 3, MAP.x1 - 3), clamp(p.z + 12, MAP.z0 + 3, MAP.z1 - 3));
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
        if (type === 'blade') return 0x7df3ff;
        if (type === 'radius') return 0xffc83d;
        if (type === 'speed') return 0xff5ad8;
        if (type === 'heal') return 0x5fe08f;
        if (type === 'magnet') return 0xc58bff;
        if (type === 'boost') return 0x7dffb0;
        return 0x5fe08f;
      }
      var pickupGeoCache = {};
      function spawnPickup(type, x, z, opt) {
        opt = opt || {};
        var color = pickupColor(type);
        var g = new THREE.Group();
        var core = new THREE.Mesh(K.geo('blPkCore', function () { return new THREE.OctahedronGeometry(0.32, 0); }),
          K.mat(color, { basic: true }));
        g.add(core);
        var ring = new THREE.Mesh(K.geo('blPkRing', function () { return new THREE.TorusGeometry(0.46, 0.055, 5, 20); }),
          K.mat(color, { basic: true, opacity: 0.65 }));
        ring.rotation.x = -Math.PI / 2;
        g.add(ring);
        var glow = new THREE.Sprite(new THREE.SpriteMaterial({
          map: K.glowTexture('rgba(255,255,255,.95)'), color: color,
          transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false
        }));
        glow.scale.set(2.0, 2.0, 1);
        g.add(glow);
        var plate = null;
        if (type !== 'heal') {
          var label = type === 'blade' ? '🗡' : type === 'radius' ? 'R' : type === 'speed' ? 'S' : type === 'magnet' ? 'M' : '⚡';
          var tex;
          if (type === 'blade') {
            tex = K.canvasTex(96, 96, function (c) {
              c.fillStyle = '#0c2c40'; c.beginPath(); c.arc(48, 48, 44, 0, Math.PI * 2); c.fill();
              c.strokeStyle = '#9ff6ff'; c.lineWidth = 5; c.stroke();
              c.save(); c.translate(48, 48); c.rotate(-Math.PI / 4);
              c.fillStyle = '#dffcff'; c.fillRect(-5, -30, 10, 42);
              c.beginPath(); c.moveTo(-5, -30); c.lineTo(0, -42); c.lineTo(5, -30); c.fill();
              c.fillStyle = '#ffc83d'; c.fillRect(-14, 12, 28, 6); c.fillRect(-4, 18, 8, 14);
              c.restore();
            });
          } else {
            tex = K.letterTexture(label, type === 'radius' ? '#ffb020' : type === 'speed' ? '#ff3fd8' : type === 'magnet' ? '#8a4cff' : '#16a34a');
          }
          plate = new THREE.Mesh(K.planeGeo(0.62, 0.62), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
          plate.position.y = 0.72;
          g.add(plate);
          g.userData.plate = plate;
        }
        if (type === 'blade') {
          // 떨어진 칼날에는 하늘로 솟는 빛기둥을 세워 눈에 띄게
          var beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: 0x7df3ff, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }));
          beam.position.y = 2.8;
          g.add(beam);
        }
        /* bl2: 반짝임 스파클 2개 + 팝인 */
        var sp1 = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTexture(), color: color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
        sp1.scale.setScalar(0.42); sp1.position.set(0.55, 0.15, 0); g.add(sp1);
        var sp2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTexture(), color: 0xffffff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
        sp2.scale.setScalar(0.3); sp2.position.set(-0.45, -0.1, 0.32); g.add(sp2);
        g.userData.sp1 = sp1; g.userData.sp2 = sp2;
        g.scale.setScalar(0.25);
        g.position.set(x, 0.95, z);
        scene.add(g);
        var p = { mesh: g, core: core, type: type, x: x, z: z, t: rand(0, TAU), y: 0.95, life: opt.life || 0, pop: 0 };
        pickups.push(p);
        return p;
      }
      function killDrop(e) {
        var st = state;
        var r = Math.random();
        // 칼날이 0개일 때는 칼날이 훨씬 잘 떨어짐
        var bladeChance = st.blades === 0 ? 0.55 : 0.1;
        if (r < bladeChance) spawnPickup('blade', e.x, e.z);
        else if (r < bladeChance + 0.06) spawnPickup('radius', e.x, e.z);
        else if (r < bladeChance + 0.12) spawnPickup('speed', e.x, e.z);
        else if (r < bladeChance + 0.16) spawnPickup('heal', e.x, e.z);
        else if (r < bladeChance + 0.2) spawnPickup('magnet', e.x, e.z);
        else if (r < bladeChance + 0.25) spawnPickup('boost', e.x, e.z);
      }
      function collect(p) {
        var st = state;
        SND.play('pickup');
        BLSFX.play('gem', 34, Math.min(14, Math.floor(st.combo / 3)));
        spawnRingFx(p.x, p.z, pickupColor(p.type), 1.5, 0.28);
        if (p.type === 'blade') {
          gainBlade(1);
          if (st.blades > 0 && st.noneBladeWarned) { st.noneBladeWarned = false; }
        } else if (p.type === 'radius') {
          if (st.radLv < 5) { st.radLv += 1; popText('반경 강화!', '#ffc83d', p.x, p.z); }
          else { st.score += 120; popText('+120', '#ffc83d', p.x, p.z); }
        } else if (p.type === 'speed') {
          if (st.spdLv < 5) { st.spdLv += 1; popText('회전 강화!', '#ff5ad8', p.x, p.z); }
          else { st.score += 120; popText('+120', '#ff5ad8', p.x, p.z); }
        } else if (p.type === 'magnet') {
          st.magnetT = 8;
          popText('🧲 자석! 아이템 흡수', '#c58bff', p.x, p.z);
        } else if (p.type === 'boost') {
          st.boostT = 8;
          popText('⚡ 이동 부스트!', '#7dffb0', p.x, p.z);
        } else {
          if (st.hp < 3) { st.hp += 1; popText('체력 회복!', '#5fe08f', p.x, p.z); }
          else { st.score += 100; popText('+100', '#5fe08f', p.x, p.z); }
        }
        fx.burst(p.x, 1.0, p.z, pickupColor(p.type), 8, 4.5, { gravity: 3, life: 0.7 });
        scene.remove(p.mesh);
      }

      /* ── 피해 · 처치 ────────────────────────── */
      function fmtDmg(d) {
        if (d >= 10) return String(Math.round(d));
        return (Math.round(d * 10) / 10).toFixed(1).replace(/\.0$/, '');
      }
      function dmgPop(at, dmg, crit) {
        var st = state;
        if (st.time - (at.lastPop === undefined ? -9 : at.lastPop) < 0.17) return;
        at.lastPop = st.time;
        popText(crit ? 'CRIT! ' + fmtDmg(dmg) : fmtDmg(dmg), crit ? '#ffe27a' : '#eaf6ff', at.x, at.z, crit ? 'crit' : 'dmg');
      }
      function damageEnemy(e, dmg, src) {
        var st = state;
        if (e.dead) return;
        if (e.def.breaks && e.breakT <= st.time && src === 'blade') {
          e.breakT = st.time + 0.9;
          breakBlade(1, 'enemy');
          popText('칼날 부서짐', '#ff9f1c', e.x, e.z);
        }
        if (e.def.armor && src === 'blade') dmg *= e.def.armor;
        var crit = src === 'dark' || dmg >= 4.2;
        SND.play('slash');
        e.hp -= dmg;
        e.hitT = 0.12;
        fx.burst(e.x, e.def.h, e.z, 0xfff2b0, 2, 2.6, { gravity: 6, life: 0.4, max: 0.16 });
        /* bl2 타격감: 스파크 · 방향성 흔들림 · 데미지/CRIT 팝업 · 미세 히트스톱 */
        var pdx = e.x - st.player.x, pdz = e.z - st.player.z;
        if (crit) {
          BLSFX.play('crit', 55);
          spawnSparkFx(e.x, e.def.h + 0.25, e.z, 0xffe27a, 1.05);
          spawnRingFx(e.x, e.z, 0xffe27a, 1.35, 0.24);
          addShake(0.2, pdx, pdz);
          if (st.status === 'playing') st.hitstop = Math.max(st.hitstop || 0, 0.035);
        } else {
          BLSFX.play('hit', 38);
          spawnSparkFx(e.x, e.def.h + 0.12, e.z, 0xfff2b0, 0.62);
          addShake(0.06, pdx, pdz);
        }
        dmgPop(e, dmg, crit);
        if (e.hp <= 0) killEnemy(e, crit);
      }
      function killEnemy(e, crit) {
        var st = state;
        SND.play('hit');
        BLSFX.play('kill', 40);
        e.dead = true;
        st.kills += 1;
        st.combo += 1;
        st.comboT = 2.4;
        var mult = 1 + Math.min(2, Math.floor(st.combo / 6) * 0.5);
        st.score += Math.round(e.def.score * mult);
        fx.burst(e.x, e.def.h, e.z, e.def.fx, 8, 5.0, { gravity: 10, life: 0.85, max: 0.24 });
        fx.burst(e.x, e.def.h * 0.8, e.z, 0xffffff, 2, 3.5, { gravity: 6, life: 0.55, max: 0.14 });
        /* bl2 처치 연출: 충격파 링 · 스파크 · 경험치 모트 · 콤보 팝업 */
        spawnRingFx(e.x, e.z, e.def.fx, 1.75, 0.34);
        spawnSparkFx(e.x, e.def.h + 0.25, e.z, e.def.fx, 0.95);
        spawnExpMote(e.x, e.z, e.def.exp > 2 ? 2 : 1);
        var big = e.kind === 'saw' || e.kind === 'shield';
        if (big) {
          st.hitstop = Math.max(st.hitstop || 0, 0.065);
          addShake(0.34, e.x - st.player.x, e.z - st.player.z);
          spawnRingFx(e.x, e.z, 0xffffff, 2.6, 0.4);
        } else if (crit) {
          st.hitstop = Math.max(st.hitstop || 0, 0.03);
        }
        if (st.combo > 1 && st.combo % 6 === 0) {
          popText('COMBO ×' + st.combo + '!', '#9ff6ff', st.player.x, st.player.z, 'combo');
          BLSFX.play('gem', 60, Math.min(14, Math.floor(st.combo / 6) + 5));
        }
        killDrop(e);
        st.exp += e.def.exp;
        if (st.exp >= st.expNeed) {
          st.exp -= st.expNeed;
          st.expNeed = Math.round(st.expNeed * 1.22 + 1);
          gainBlade(1, true);
          popText('경험치 UP +1 칼날', '#9ff6ff', st.player.x, st.player.z);
          /* bl2 레벨업 팡파르 · 배너 · 충격파 */
          banner('LEVEL UP!  +1 칼날', 'level', 1.2);
          BLSFX.play('levelup', 250);
          spawnRingFx(st.player.x, st.player.z, 0x9ff6ff, 4.4, 0.55);
          spawnRingFx(st.player.x, st.player.z, 0xffffff, 2.8, 0.42);
          spawnSparkFx(st.player.x, 1.7, st.player.z, 0x9ff6ff, 1.35);
          flashScreen('rgba(110,230,255,.5)');
        }
      }
      function damagePlayer() {
        var st = state;
        if (st.status !== 'playing' || st.invuln > 0) return;
        SND.play('hurt');
        BLSFX.play('hurt', 160);
        flashScreen('rgba(255,60,90,.55)');
        if (st.blades > 0) {
          breakBlade(1, 'hit');
          st.invuln = 1.0;
          popText('-1 칼날', '#8ff3ff', st.player.x, st.player.z);
          camShake = Math.max(camShake, 0.55);
        } else {
          st.hp -= 1;
          st.invuln = 1.6;
          camShake = Math.max(camShake, 0.95);
          fx.burst(st.player.x, 1.0, st.player.z, 0xff4d6d, 14, 6, { gravity: 8, life: 1.0, max: 0.3 });
          spawnRingFx(st.player.x, st.player.z, 0xff4d6d, 3.2, 0.4);
          spawnSparkFx(st.player.x, 1.3, st.player.z, 0xff6a80, 1.2);
          st.hitstop = Math.max(st.hitstop || 0, 0.05);
          popText('-1 체력', '#ff6a80', st.player.x, st.player.z);
          if (st.hp <= 0) gameOver();
        }
      }

      /* ── 폭발 배럴 ──────────────────────────── */
      function triggerBarrel(b, delay) {
        if (!b.alive || b.fuse >= 0) return;
        b.fuse = delay === undefined ? 0.22 : delay;
      }
      function explodeBarrel(b) {
        if (!b.alive) return;
        SND.play('explosion');
        b.alive = false;
        b.fuse = -1;
        world.remove(b.mesh);
        state.barrelsBroken += 1;
        var bx = b.x, bz = b.z;
        camShake = Math.max(camShake, 0.8);
        /* bl2 폭발 연출: 충격파 링 · 스파크 · 히트스톱 · 플래시 */
        BLSFX.play('shock', 150);
        spawnRingFx(bx, bz, 0xffb020, 6.4, 0.5);
        spawnRingFx(bx, bz, 0xfff0b0, 3.8, 0.36);
        for (var sb = 0; sb < 5; sb++) spawnSparkFx(bx + rand(-1.2, 1.2), 1.1 + rand(0, 0.8), bz + rand(-1.2, 1.2), sb % 2 ? 0xffc83d : 0xffffff, 1.1 + rand(0, 0.5));
        state.hitstop = Math.max(state.hitstop || 0, 0.05);
        flashScreen('rgba(255,170,70,.42)');
        // 시각: 불꽃 + 연기 + 충격파 고리
        fx.burst(bx, 1.0, bz, 0xffc83d, 24, 11, { gravity: 4, life: 1.1, max: 0.42 });
        fx.burst(bx, 1.0, bz, 0xff6a3d, 20, 9, { gravity: 3, life: 1.2, max: 0.5 });
        fx.burst(bx, 1.2, bz, 0x5a5a66, 14, 6, { gravity: -1, life: 1.4, max: 0.6 });
        fx.burst(bx, 1.0, bz, 0xffffff, 8, 7, { gravity: 0, life: 0.6, max: 0.3 });
        spawnBlast(bx, bz, 5.6, 0xffb020);
        // 범위 피해
        for (var i = 0; i < enemies.length; i++) {
          var e = enemies[i];
          if (e.dead) continue;
          if (d2(e.x, e.z, bx, bz) < 5.6 * 5.6) damageEnemy(e, 18, 'barrel');
        }
        var bo = state.boss;
        if (bo && !bo.dead && d2(bo.x, bo.z, bx, bz) < 6.5 * 6.5) damageBoss(38);
        // 연쇄 폭발
        for (var j = 0; j < barrels.length; j++) {
          var o = barrels[j];
          if (o.alive && o !== b && d2(o.x, o.z, bx, bz) < 5.0 * 5.0) triggerBarrel(o, 0.16);
        }
        // 폭발 통은 적·보스에게만 피해를 줍니다 (플레이어는 다치지 않음)
      }
      function spawnBlast(x, z, radius, color) {
        var m = new THREE.Mesh(K.geo('blBlast', function () { return new THREE.TorusGeometry(1, 0.12, 6, 40); }),
          new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.95 }));
        m.rotation.x = -Math.PI / 2;
        m.position.set(x, 0.4, z);
        scene.add(m);
        shocks.push({ mesh: m, x: x, z: z, r: 0.6, maxR: radius, t: 0, hitPlayer: false, hitBlade: false, blast: true, speed: 26 });
        var ball = new THREE.Mesh(K.sphereGeo(1, 12), new THREE.MeshBasicMaterial({ color: 0xfff0b0, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
        ball.position.set(x, 1.0, z);
        scene.add(ball);
        shocks.push({ mesh: ball, x: x, z: z, r: 0.6, maxR: radius * 0.72, t: 0, hitPlayer: true, hitBlade: true, blast: true, speed: 34, ball: true });
      }

      /* ── 보스 ───────────────────────────────── */
      function spawnBoss() {
        var st = state;
        SND.play('alert');
        BLSFX.play('bossWarn', 600);
        flashScreen('rgba(255,50,70,.58)', 110);
        addShake(0.55, 0, 0);
        st.phase = 'boss';
        var p = st.player;
        var a = rand(0, TAU);
        var bx = clamp(p.x + Math.cos(a) * 14, MAP.x0 + 6, MAP.x1 - 6);
        var bz = clamp(p.z + Math.sin(a) * 14, MAP.z0 + 6, MAP.z1 - 6);
        var hp = 80 + st.stage * 60;
        var b = {
          x: bx, z: bz, r: 1.85 + st.stage * 0.07, hp: hp, maxHp: hp,
          t: 0, speed: Math.min(3.0 + st.stage * 0.19, TUNE.playerSpeed * TUNE.enemyMaxSpdRatio),
          chargeT: 0, chargeCd: 3.8, shockT: 5.2, summonT: 7.4,
          cvx: 0, cvz: 0, hitT: 0, bcd: [], dead: false,
          melee: { st: 'idle', t: 0, cd: 1.7, hit: false }, warn: null,
          mesh: buildBoss(st.stage)
        };
        b.mesh.scale.setScalar(1.42);
        b.mesh.position.set(b.x, 0, b.z);
        scene.add(b.mesh);
        st.boss = b;
        bossBar.hidden = false;
        bossFill.style.width = '100%';
        /* bl2: 보스 등장 연출 (경고 배너 · 붉은 충격파 링 · 스파크) */
        spawnRingFx(bx, bz, 0xff5a5a, 5.6, 0.6);
        spawnRingFx(bx, bz, 0xffe27a, 3.2, 0.45);
        spawnSparkFx(bx, 2.4, bz, 0xffe27a, 1.6);
        banner('⚠ BOSS 등장!', 'boss', 2.0);
      }
      function damageBoss(dmg, src) {
        var b = state.boss;
        if (!b || b.dead) return;
        var st = state;
        var crit = src === 'dark' || dmg >= 10;
        SND.play('hit');
        b.hp -= dmg;
        b.hitT = 0.1;
        if (b.hp < 0) b.hp = 0;
        bossFill.style.width = (b.hp / b.maxHp * 100).toFixed(1) + '%';
        /* bl2 보스 타격 연출 */
        if (st.time - (b.lastPop === undefined ? -9 : b.lastPop) > 0.16) {
          b.lastPop = st.time;
          popText(crit ? 'CRIT! ' + fmtDmg(dmg) : fmtDmg(dmg), crit ? '#ffe27a' : '#eaf6ff', b.x, b.z + 0.4, crit ? 'crit' : 'dmg');
        }
        spawnSparkFx(b.x + rand(-0.9, 0.9), 2.0 + rand(-0.3, 0.6), b.z + rand(-0.4, 0.4), crit ? 0xffe27a : 0xfff2b0, crit ? 1.15 : 0.7);
        BLSFX.play(crit ? 'crit' : 'hit', crit ? 55 : 42);
        if (crit) {
          spawnRingFx(b.x, b.z, 0xffe27a, 2.8, 0.28);
          addShake(0.22, b.x - st.player.x, b.z - st.player.z);
          if (st.status === 'playing') st.hitstop = Math.max(st.hitstop || 0, 0.03);
        }
        if (b.hp <= 0) defeatBoss();
      }
      function dropBossWarn(b) {
        if (b && b.warn) { scene.remove(b.warn); b.warn = null; }
      }
      function defeatBoss() {
        var st = state;
        var b = st.boss;
        if (!b || b.dead) return;
        SND.play('boom');
        b.dead = true;
        dropBossWarn(b);
        scene.remove(b.mesh);
        fx.burst(b.x, 2.0, b.z, 0xffc83d, 24, 9, { gravity: 4, life: 1.6, max: 0.5 });
        fx.burst(b.x, 1.3, b.z, 0x7df3ff, 18, 7, { gravity: 2, life: 1.5, max: 0.42 });
        st.score += 400 * st.stage;
        st.kills += 1;
        st.phase = 'clear';
        st.clearT = 0;
        bossBar.hidden = true;
        SND.play('clear');
        banner('STAGE ' + st.stage + ' CLEAR!', 'clear', 2.7);
        gainBlade(1, true);
        camShake = Math.max(camShake, 0.8);
        /* bl2: 보스 격파 연출 */
        st.hitstop = Math.max(st.hitstop || 0, 0.12);
        BLSFX.play('victory', 500);
        spawnRingFx(b.x, b.z, 0xffe27a, 8.5, 0.7);
        spawnRingFx(b.x, b.z, 0x7df3ff, 5.5, 0.55);
        spawnRingFx(b.x, b.z, 0xffffff, 3.5, 0.4);
        for (var dbi = 0; dbi < 8; dbi++) spawnSparkFx(b.x + rand(-2, 2), 1.4 + rand(0, 2), b.z + rand(-2, 2), dbi % 2 ? 0xffe27a : 0x9ff6ff, 1.2 + rand(0, 0.8));
        flashScreen('rgba(255,235,150,.5)', 120);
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
      /* 근접 무기 휘두르기 — 예고 링 · 궤적 호 */
      function spawnSwingWarn(b) {
        var m = new THREE.Mesh(K.geo('blSwingWarn', function () { return new THREE.TorusGeometry(2.6, 0.14, 5, 36); }),
          new THREE.MeshBasicMaterial({ color: 0xff6a3d, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
        m.rotation.x = -Math.PI / 2;
        m.position.set(b.x, 0.07, b.z);
        scene.add(m);
        return m;
      }
      function spawnSwingArc(b) {
        var grp = new THREE.Group();
        grp.position.set(b.x, 1.15, b.z);
        grp.rotation.y = b.mesh.rotation.y;
        var mesh = new THREE.Mesh(
          new THREE.RingGeometry(1.1, 4.9, 30, 1, Math.PI * 1.5 - 1.25, 2.5),
          new THREE.MeshBasicMaterial({
            color: 0xffe6c0, transparent: true, opacity: 0.62, side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending, depthWrite: false
          }));
        mesh.rotation.x = -Math.PI / 2;
        grp.add(mesh);
        var trail = new THREE.Mesh(
          new THREE.RingGeometry(0.9, 4.4, 30, 1, Math.PI * 1.5 - 1.05, 2.1),
          new THREE.MeshBasicMaterial({
            color: 0xffffff, transparent: true, opacity: 0.3, side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending, depthWrite: false
          }));
        trail.rotation.x = -Math.PI / 2;
        trail.position.y = 0.16;
        grp.add(trail);
        scene.add(grp);
        arcs.push({ grp: grp, mesh: mesh, trail: trail, t: 0, life: 0.42, baseY: b.mesh.rotation.y });
      }
      function updateArcs(dt) {
        for (var i = arcs.length - 1; i >= 0; i--) {
          var a = arcs[i];
          a.t += dt;
          var k = clamp(a.t / a.life, 0, 1);
          a.grp.rotation.y = a.baseY - 0.85 + 1.7 * k;
          a.mesh.material.opacity = 0.62 * (1 - k);
          a.trail.material.opacity = 0.3 * (1 - k);
          a.mesh.scale.setScalar(0.9 + 0.25 * k);
          a.trail.scale.setScalar(0.9 + 0.25 * k);
          if (a.t >= a.life) {
            scene.remove(a.grp);
            a.mesh.geometry.dispose();
            a.mesh.material.dispose();
            a.trail.geometry.dispose();
            a.trail.material.dispose();
            arcs.splice(i, 1);
          }
        }
      }
      function updateShocks(dt) {
        var st = state;
        for (var i = shocks.length - 1; i >= 0; i--) {
          var s = shocks[i];
          s.t += dt;
          var spd = s.speed || 12;
          s.r += spd * dt;
          if (s.ball) {
            s.mesh.scale.setScalar(Math.max(0.1, s.r * 0.9));
            s.mesh.material.opacity = Math.max(0, 0.9 - s.t * 1.9);
          } else {
            s.mesh.scale.set(s.r, s.r, s.ball ? s.r : 1);
            s.mesh.material.opacity = Math.max(0, 0.9 - s.t * (s.blast ? 1.3 : 0.5));
          }
          if (!s.hitPlayer) {
            var pd = Math.sqrt(d2(st.player.x, st.player.z, s.x, s.z));
            if (s.blast) {
              if (s.r >= pd) { s.hitPlayer = true; }
            } else {
              if (s.r >= pd && s.r - spd * dt < pd) {
                s.hitPlayer = true;
                damagePlayer();
              }
            }
          }
          var orb = orbitRadius();
          if (!s.blast && !s.hitBlade && st.blades > 0 && s.r >= orb - 0.3 && s.r < orb + 0.8) {
            s.hitBlade = true;
            breakBlade(1, 'boss');
            popText('충격파! -1 칼날', '#ff9c8a', st.player.x, st.player.z);
          }
          if (s.t > (s.blast ? 1.0 : 2.0) || (s.maxR && s.r > s.maxR)) {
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
        var m = b.mesh;
        var mel = b.melee;
        var swinging = mel.st === 'wind' || mel.st === 'swing';

        if (b.chargeT > 0) {
          b.chargeT -= dt;
          b.x += b.cvx * dt;
          b.z += b.cvz * dt;
          b.x = clamp(b.x, MAP.x0 + 3, MAP.x1 - 3);
          b.z = clamp(b.z, MAP.z0 + 3, MAP.z1 - 3);
        } else {
          /* 근접 무기 휘두르기 패턴 */
          if (mel.st === 'idle') {
            mel.cd -= dt;
            if (mel.cd <= 0 && d < 5.6) {
              mel.st = 'wind'; mel.t = 0; mel.hit = false;
              b.warn = spawnSwingWarn(b);
              SND.play('whoosh');
              popText('휘두르기!', '#ffb3a8', b.x, b.z);
            }
          } else if (mel.st === 'wind') {
            mel.t += dt;
            if (b.warn) {
              var wk = clamp(mel.t / 0.62, 0, 1);
              b.warn.scale.set(1.0 + wk * 1.3, 1.0 + wk * 1.3, 1);
              b.warn.material.opacity = 0.18 + 0.42 * Math.abs(Math.sin(mel.t * 16));
              b.warn.position.set(b.x, 0.07, b.z);
            }
            if (mel.t >= 0.62) {
              mel.st = 'swing'; mel.t = 0;
              SND.play('slash');
              camShake = Math.max(camShake, 0.75);
              dropBossWarn(b);
              spawnSwingArc(b);
            }
          } else if (mel.st === 'swing') {
            mel.t += dt;
            if (!mel.hit && mel.t > 0.09) {
              mel.hit = true;
              if (d < 5.4) {
                var fa = Math.atan2(dx, dz);
                var diff = Math.abs(((fa - m.rotation.y + Math.PI) % TAU + TAU) % TAU - Math.PI);
                if (diff < 1.6) damagePlayer();
              }
            }
            if (mel.t >= 0.34) { mel.st = 'recover'; mel.t = 0; }
          } else {
            mel.t += dt;
            if (mel.t >= 0.4) {
              mel.st = 'idle'; mel.t = 0;
              mel.cd = Math.max(1.5, 3.0 - st.stage * 0.18);
            }
          }

          if (!swinging) {
            if (d > 4.2) { b.x += ux * b.speed * dt; b.z += uz * b.speed * dt; }
            else if (d < 3.0) { b.x -= ux * b.speed * 0.55 * dt; b.z -= uz * b.speed * 0.55 * dt; }
            b.chargeCd -= dt;
            if (b.chargeCd <= 0 && mel.st === 'idle') {
              b.chargeCd = Math.max(2.8, 4.4 - st.stage * 0.2);
              b.chargeT = 0.6;
              b.cvx = ux * (12 + st.stage * 1.5);
              b.cvz = uz * (12 + st.stage * 1.5);
              SND.play('whoosh');
            }
            b.shockT -= dt;
            if (b.shockT <= 0) {
              b.shockT = Math.max(4.2, 7.2 - st.stage * 0.3);
              spawnShock(b);
            }
            b.summonT -= dt;
            if (b.summonT <= 0 && aliveCount() < 10) {
              b.summonT = 7.5;
              spawnAround(pickKind(st.stage, 3), 4, 8);
            }
          }
        }
        pushOut(b, b.r);

        m.position.set(b.x, 0, b.z);
        var target = Math.atan2(ux, uz);
        m.rotation.y = lerpAng(m.rotation.y, target, 1 - Math.pow(swinging ? 0.07 : 0.02, dt));
        var ud = m.userData;

        /* 팔·검 휘두르기 애니메이션 */
        var raise = 0, sweep = 0;
        if (mel.st === 'wind') {
          raise = clamp(mel.t / 0.62, 0, 1);
          raise = raise * raise * (3 - 2 * raise);
        } else if (mel.st === 'swing') {
          sweep = clamp(mel.t / 0.34, 0, 1);
          sweep = sweep * sweep * (3 - 2 * sweep);
          raise = 1 - sweep;
        } else if (mel.st === 'recover') {
          sweep = 1 - clamp(mel.t / 0.4, 0, 1);
        }
        var idleSway = Math.sin(b.t * 2.2) * 0.06;
        ud.armR.rotation.x = lerp(-0.28 + idleSway, -2.05, raise) + sweep * 1.35;
        ud.armR.rotation.y = lerp(-0.1, 1.05, raise) - sweep * 1.85;
        ud.armL.rotation.x = 0.1 + Math.sin(b.t * 2.2 + 0.6) * 0.07 - sweep * 0.5;
        ud.armL.rotation.y = lerp(0.12, -0.5, raise);
        ud.torso.rotation.x = raise * 0.14 - sweep * 0.22;
        ud.torso.rotation.y = -raise * 0.18 + sweep * 0.26;
        ud.head.rotation.y = -raise * 0.1 + sweep * 0.12;
        ud.legL.rotation.x = -raise * 0.12 + sweep * 0.2;
        ud.legR.rotation.x = raise * 0.15 - sweep * 0.25;
        ud.cape.rotation.x = 0.06 + Math.sin(b.t * 2.6) * 0.05 + raise * 0.22 - sweep * 0.28;
        for (var ci = 0; ci < ud.capeSegs.length; ci++) {
          ud.capeSegs[ci].rotation.x = Math.sin(b.t * 2.4 + ci * 0.7) * 0.09;
        }
        ud.ring.rotation.z += dt * 0.8;
        ud.ring.material.opacity = 0.32 + Math.sin(b.t * 3) * 0.12;
        ud.coreGlow.scale.setScalar(1.55 + Math.sin(b.t * 5) * 0.2 + raise * 0.55);
        ud.bladeGlow.material.opacity = 0.32 + raise * 0.4;
        ud.eyeGlow.material.opacity = 0.62 + Math.sin(b.t * 4) * 0.16 + raise * 0.22;
        if (ud.aura) {
          ud.aura.material.opacity = 0.22 + Math.sin(b.t * 2.6) * 0.08 + raise * 0.22;
          var auS = 6.2 + Math.sin(b.t * 2.2) * 0.45 + raise * 1.6;
          ud.aura.scale.set(auS, auS, 1);
        }
        if (b.hitT > 0) {
          b.hitT -= dt;
          ud.core.material = bossWhiteM;
          if (!b.flashing) {
            b.flashing = true;
            for (var bf = 0; bf < ud.flash.length; bf++) ud.flash[bf].m.material = bossWhiteM;
          }
        } else {
          ud.core.material = ud.glowM;
          if (b.flashing) {
            b.flashing = false;
            for (var bf2 = 0; bf2 < ud.flash.length; bf2++) ud.flash[bf2].m.material = ud.flash[bf2].mat;
          }
        }
        if (d < b.r + TUNE.heroR + 0.25) damagePlayer();
      }

      /* ── 속성 검 공격 ───────────────────────── */
      function stageElems(stage) {
        var out = [];
        for (var i = 0; i < ELEM_ORDER.length; i++) {
          if (stage >= ELEM_STAGE[ELEM_ORDER[i]]) out.push(ELEM_ORDER[i]);
        }
        return out;
      }
      function applyElems() {
        var st = state;
        if (!st) return [];
        var want = stageElems(st.stage);
        var added = [];
        for (var i = 0; i < want.length; i++) {
          if (st.elems.indexOf(want[i]) < 0) added.push(want[i]);
        }
        st.elems = want;
        for (var b = 0; b < bladeMeshes.length; b++) {
          var ty = st.elems[b % st.elems.length];
          var old = bladeMeshes[b];
          if (old.userData && old.userData.type === ty) continue;
          var px = old.position.x, py = old.position.y, pz = old.position.z;
          var bs = (old.userData && old.userData.bscale) ? old.userData.bscale : 1.32;
          scene.remove(old);
          var nm = buildBlade(ty);
          nm.position.set(px, py, pz);
          nm.scale.setScalar(bs);
          nm.userData.cd = rand(0.25, 0.9);
          scene.add(nm);
          bladeMeshes[b] = nm;
        }
        if (added.length) {
          var labels = [], descs = [];
          for (var a = 0; a < added.length; a++) {
            labels.push(ELEM[added[a]].em + ' ' + ELEM[added[a]].name);
            descs.push(ELEM[added[a]].desc);
          }
          unlockEl.innerHTML = '<b>' + labels.join(' · ') + ' 해금!</b><span>' + descs.join(' / ') + '</span>';
          st.unlockT = st.time + 3.4;
          SND.play('evolve');
          for (var c = 0; c < added.length; c++) {
            var chip = elemChipEls[added[c]];
            if (chip) {
              chip.classList.add('pop');
              window.setTimeout(function (el) {
                return function () { el.classList.remove('pop'); };
              }(chip), 520);
            }
          }
        }
        return added;
      }
      function nearestTarget(x, z, range) {
        var best = null, bd = range * range;
        for (var i = 0; i < enemies.length; i++) {
          var e = enemies[i];
          if (e.dead) continue;
          var dd = d2(e.x, e.z, x, z);
          if (dd < bd) { bd = dd; best = e; }
        }
        var bo = state.boss;
        if (bo && !bo.dead) {
          var db = d2(bo.x, bo.z, x, z);
          if (db < bd) { best = bo; }
        }
        return best;
      }
      function hitTarget(tg, dmg, src) {
        if (!tg || tg.dead) return;
        if (tg === state.boss) damageBoss(dmg);
        else damageEnemy(tg, dmg, src);
      }
      function fireBurstAt(x, z) {
        fx.burst(x, 1.0, z, 0xffb040, 8, 5, { gravity: 2, life: 0.55, max: 0.22 });
        fx.burst(x, 1.0, z, 0xff5a1a, 5, 4, { gravity: 1, life: 0.6, max: 0.26 });
      }
      function spawnFireBolt(x, z, target) {
        var g = new THREE.Group();
        var core = new THREE.Mesh(K.geo('blFireBall', function () { return new THREE.SphereGeometry(0.26, 10, 8); }),
          new THREE.MeshBasicMaterial({ color: 0xffe0a0 }));
        g.add(core);
        var gl = new THREE.Sprite(new THREE.SpriteMaterial({
          map: K.glowTexture('rgba(255,170,70,.95)'), color: 0xff8a3c,
          transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false
        }));
        gl.scale.set(1.9, 1.9, 1);
        g.add(gl);
        g.position.set(x, 1.0, z);
        scene.add(g);
        bolts.push({
          kind: 'fire', mesh: g, x: x, z: z, lx: target.x, lz: target.z, target: target,
          spd: 27, t: 0, life: 1.25, dmg: 2.4
        });
        SND.play('plasma');
      }
      function makeZap(x1, z1, x2, z2) {
        var pts = [], n = 7;
        for (var i = 0; i <= n; i++) {
          var t = i / n;
          var px = lerp(x1, x2, t), py = 1.0 + rand(-0.12, 0.12), pz = lerp(z1, z2, t);
          if (i > 0 && i < n) { px += rand(-0.25, 0.25); py += rand(-0.22, 0.22); pz += rand(-0.25, 0.25); }
          pts.push(px, py, pz);
        }
        var geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
        var m = new THREE.Line(geo, new THREE.LineBasicMaterial({
          color: 0xd8f6ff, transparent: true, opacity: 1,
          blending: THREE.AdditiveBlending, depthWrite: false
        }));
        scene.add(m);
        bolts.push({ kind: 'zap', mesh: m, x: x2, z: z2, t: 0, life: 0.2 });
      }
      function zapTarget(x, z, target) {
        makeZap(x, z, target.x, target.z);
        hitTarget(target, 2.0, 'bolt');
        // 연쇄 감전 1회
        var second = null, bd = 25;
        for (var i = 0; i < enemies.length; i++) {
          var e = enemies[i];
          if (e.dead || e === target) continue;
          var dd = d2(e.x, e.z, target.x, target.z);
          if (dd < bd) { bd = dd; second = e; }
        }
        if (second) {
          makeZap(target.x, target.z, second.x, second.z);
          hitTarget(second, 1.2, 'bolt');
        }
        fx.burst(target.x, 1.0, target.z, 0xa8e8ff, 7, 5.5, { gravity: 2, life: 0.5, max: 0.2 });
        fx.burst(target.x, 1.2, target.z, 0xfff27a, 3, 4, { gravity: 1, life: 0.4, max: 0.16 });
        SND.play('laser');
      }
      function spawnDarkWave(x, z, target) {
        var ang = Math.atan2(target.x - x, target.z - z);
        var grp = new THREE.Group();
        grp.position.set(x, 1.0, z);
        grp.rotation.y = ang;
        var mesh = new THREE.Mesh(
          new THREE.RingGeometry(0.55, 1.35, 22, 1, Math.PI * 1.5 - 1.1, 2.2),
          new THREE.MeshBasicMaterial({
            color: 0xb45cff, transparent: true, opacity: 0.95, side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending, depthWrite: false
          }));
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.z = 0.8;
        grp.add(mesh);
        var core = new THREE.Mesh(
          new THREE.RingGeometry(0.35, 1.0, 20, 1, Math.PI * 1.5 - 1.0, 2.0),
          new THREE.MeshBasicMaterial({
            color: 0xffffff, transparent: true, opacity: 0.7, side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending, depthWrite: false
          }));
        core.rotation.x = -Math.PI / 2;
        core.position.set(0, 0.05, 0.85);
        grp.add(core);
        scene.add(grp);
        bolts.push({
          kind: 'dark', grp: grp, mesh: mesh, core: core, x: x, z: z,
          vx: Math.sin(ang) * 18, vz: Math.cos(ang) * 18,
          t: 0, life: 1.05, dmg: 3.4, hits: []
        });
        SND.play('blackhole');
      }
      function updateElementAttacks(dt) {
        var st = state;
        for (var i = 0; i < bladeMeshes.length; i++) {
          var m = bladeMeshes[i];
          if (!m || !m.userData) continue;
          var ty = m.userData.type;
          if (ty !== 'fire' && ty !== 'bolt' && ty !== 'dark') continue;
          if (m.userData.cd > 0) { m.userData.cd -= dt; continue; }
          var bx = m.position.x, bz = m.position.z;
          if (ty === 'fire') {
            var t1 = nearestTarget(bx, bz, 11);
            if (t1) { m.userData.cd = 1.9; spawnFireBolt(bx, bz, t1); }
          } else if (ty === 'bolt') {
            var t2 = nearestTarget(bx, bz, 10.5);
            if (t2) { m.userData.cd = 2.2; zapTarget(bx, bz, t2); }
          } else {
            var t3 = nearestTarget(bx, bz, 13);
            if (t3) { m.userData.cd = 3.3; spawnDarkWave(bx, bz, t3); }
          }
        }
      }
      function updateBolts(dt) {
        var st = state;
        for (var i = bolts.length - 1; i >= 0; i--) {
          var b = bolts[i];
          b.t += dt;
          if (b.kind === 'zap') {
            b.mesh.material.opacity = Math.max(0, 1 - b.t / b.life);
            if (b.t >= b.life) {
              scene.remove(b.mesh);
              b.mesh.geometry.dispose();
              b.mesh.material.dispose();
              bolts.splice(i, 1);
            }
            continue;
          }
          if (b.kind === 'fire') {
            var tg = b.target;
            if (tg && !tg.dead) { b.lx = tg.x; b.lz = tg.z; }
            var dx = b.lx - b.x, dz = b.lz - b.z;
            var d = Math.sqrt(dx * dx + dz * dz) || 0.001;
            var step = b.spd * dt;
            var hitR = (tg && !tg.dead) ? (tg.r || 0.8) + 0.35 : 0.4;
            if (d <= step + hitR || b.t > b.life) {
              fireBurstAt(b.x, b.z);
              for (var j = 0; j < enemies.length; j++) {
                var e = enemies[j];
                if (e.dead) continue;
                var rr = 1.7 + e.r;
                if (d2(e.x, e.z, b.x, b.z) < rr * rr) damageEnemy(e, e === tg ? 2.4 : 1.5, 'fire');
              }
              var bo = st.boss;
              if (bo && !bo.dead && d2(bo.x, bo.z, b.x, b.z) < (1.9 + bo.r) * (1.9 + bo.r)) damageBoss(2.4);
              scene.remove(b.mesh);
              bolts.splice(i, 1);
              continue;
            }
            b.x += dx / d * step;
            b.z += dz / d * step;
            b.mesh.position.set(b.x, 1.0 + Math.sin(b.t * 14) * 0.06, b.z);
            if (Math.random() < dt * 30) {
              fx.burst(b.x, 1.0, b.z, 0xff8a3c, 1, 1.4, { gravity: -1, life: 0.35, max: 0.2 });
            }
            continue;
          }
          /* 암흑 검기: 관통 */
          b.x += b.vx * dt;
          b.z += b.vz * dt;
          b.grp.position.set(b.x, 1.0, b.z);
          b.mesh.rotation.z += dt * 7;
          b.mesh.material.opacity = 0.95 * (1 - b.t / b.life * 0.6);
          for (var k = 0; k < enemies.length; k++) {
            var en = enemies[k];
            if (en.dead || b.hits.indexOf(en) >= 0) continue;
            var rr2 = 1.5 + en.r;
            if (d2(en.x, en.z, b.x, b.z) < rr2 * rr2) {
              b.hits.push(en);
              damageEnemy(en, b.dmg, 'dark');
              fx.burst(en.x, 1.1, en.z, 0xb45cff, 6, 5, { gravity: 2, life: 0.5, max: 0.22 });
            }
          }
          var bbo = st.boss;
          if (bbo && !bbo.dead && b.hits.indexOf(bbo) < 0) {
            var rb2 = 1.5 + bbo.r;
            if (d2(bbo.x, bbo.z, b.x, b.z) < rb2 * rb2) { b.hits.push(bbo); damageBoss(b.dmg, 'dark'); }
          }
          if (b.t > b.life) {
            scene.remove(b.grp);
            b.mesh.geometry.dispose();
            b.mesh.material.dispose();
            b.core.geometry.dispose();
            b.core.material.dispose();
            bolts.splice(i, 1);
          }
        }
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
        BLSFX.play('wave', 400);
        banner('WAVE ' + st.wave + ' / ' + WAVES_PER_STAGE, '', 1.2);
      }
      function nextStage() {
        var st = state;
        st.stage += 1;
        st.wave = 0;
        st.boss = null;
        bossBar.hidden = true;
        // 배럴 복구
        barrels.forEach(function (b) {
          if (!b.alive) { b.alive = true; b.fuse = -1; b.mesh.position.set(b.x, 0, b.z); b.mesh.scale.setScalar(1); b.spark.visible = true; world.add(b.mesh); }
        });
        var added = applyElems();
        banner('STAGE ' + st.stage + (added.length ? ' · ' + ELEM[added[0]].em + ' ' + ELEM[added[0]].name + ' 해금!' : ''), added.length ? 'clear' : '', 2.0);
        startWave();
      }
      function updateWaves(dt) {
        var st = state;
        if (st.phase === 'wave') {
          st.waveT += dt;
          while (st.queue.length && st.queue[0].t <= st.waveT) {
            if (aliveCount() >= ENEMY_CAP) break;
            spawnAround(st.queue.shift().kind, 17, 23);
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
      function blockedAt(x, z, radius) {
        for (var i = 0; i < pillars.length; i++) {
          var p = pillars[i];
          var dx = x - p.x, dz = z - p.z;
          var min = radius + p.r;
          if (dx * dx + dz * dz < min * min) return true;
        }
        for (var j = 0; j < barrels.length; j++) {
          var b = barrels[j];
          if (!b.alive) continue;
          var bx = x - b.x, bz = z - b.z;
          var bm = radius + b.r;
          if (bx * bx + bz * bz < bm * bm) return true;
        }
        return false;
      }
      function pushOut(o, radius) {
        o.x = clamp(o.x, MAP.x0 + radius + 0.2, MAP.x1 - radius - 0.2);
        o.z = clamp(o.z, MAP.z0 + radius + 0.2, MAP.z1 - radius - 0.2);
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
        for (var j = 0; j < barrels.length; j++) {
          var b = barrels[j];
          if (!b.alive) continue;
          var bx = o.x - b.x, bz = o.z - b.z;
          var bd = Math.sqrt(bx * bx + bz * bz);
          var bm = radius + b.r;
          if (bd < bm && bd > 0.0001) {
            o.x = b.x + bx / bd * bm;
            o.z = b.z + bz / bd * bm;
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
        var spdMax = TUNE.playerSpeed * (st.boostT > 0 ? 1.4 : 1);
        var accel = 1 - Math.pow(0.0002, dt);
        p.vx = lerp(p.vx, ix * spdMax, accel);
        p.vz = lerp(p.vz, iy * spdMax, accel);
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

        if (st.boostT > 0 && Math.random() < dt * 26) {
          fx.burst(p.x - p.vx * 0.08, 0.5, p.z - p.vz * 0.08, 0x7dffb0, 1, 1.2, { gravity: -1, life: 0.5, max: 0.22 });
        }
        /* bl2: 이동 잔상 · 먼지 · 망토/깃털 흔들림 · 림라이트 맥동 */
        if (spd > 3.2) {
          st.ghostT -= dt;
          if (st.ghostT <= 0) { st.ghostT = 0.055; spawnHeroGhost(p.x, p.z, p.face, amp); }
        }
        if (spd > 2.5) {
          st.dustT -= dt;
          if (st.dustT <= 0) { st.dustT = 0.1; fx.burst(p.x - p.vx * 0.04, 0.14, p.z - p.vz * 0.04, 0xc9d4e6, 1, 1.2, { gravity: 1.2, life: 0.42, max: 0.2 }); }
        }
        if (ud.capeMesh) ud.capeMesh.rotation.z = Math.sin(p.walk * 1.35) * 0.16 * amp + Math.sin(st.time * 2.1) * 0.035;
        if (ud.plume) {
          ud.plume.rotation.z = Math.sin(p.walk * 1.7 + 0.5) * 0.32 * amp;
          ud.plume.rotation.x = -0.12 - amp * 0.32 + Math.sin(st.time * 5.2) * 0.05;
        }
        if (ud.halo) ud.halo.material.opacity = 0.2 + 0.08 * Math.sin(st.time * 3.2) + amp * 0.07;
      }

      function bladeHits() {
        var st = state;
        var t = st.time;
        var n = bladeMeshes.length;
        for (var i = 0; i < n; i++) {
          var bm = bladeMeshes[i];
          var ty = (bm && bm.userData) ? bm.userData.type : 'steel';
          var bx = bladePos[i * 2], bz = bladePos[i * 2 + 1];
          var extra = ty === 'dark' ? 0.45 : 0;
          var dmg = TUNE.bladeDmg * (ty === 'dark' ? 1.7 : 1);
          var cd = TUNE.bladeCd * (ty === 'dark' ? 0.9 : 1);
          for (var j = 0; j < enemies.length; j++) {
            var e = enemies[j];
            if (e.dead) continue;
            var rr = e.r + 0.95 + extra;
            if (d2(bx, bz, e.x, e.z) > rr * rr) continue;
            if (!(e.bcd[i] > t)) {
              e.bcd[i] = t + cd;
              damageEnemy(e, dmg, 'blade');
            }
          }
          // 폭발 배럴
          for (var b = 0; b < barrels.length; b++) {
            var ba = barrels[b];
            if (!ba.alive || ba.fuse >= 0) continue;
            var br = ba.r + 0.95;
            if (d2(bx, bz, ba.x, ba.z) <= br * br) triggerBarrel(ba, 0.12);
          }
        }
        var bo = st.boss;
        if (bo && !bo.dead) {
          var rb = bo.r + 1.0;
          for (i = 0; i < n; i++) {
            var bm2 = bladeMeshes[i];
            var ty2 = (bm2 && bm2.userData) ? bm2.userData.type : 'steel';
            if (d2(bladePos[i * 2], bladePos[i * 2 + 1], bo.x, bo.z) > rb * rb) continue;
            if (!(bo.bcd[i] > t)) {
              bo.bcd[i] = t + TUNE.bladeCd;
              damageBoss(TUNE.bladeDmg * (ty2 === 'dark' ? 1.7 : 1), ty2);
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
          var spd = Math.min(e.def.spd * (1 + (st.stage - 1) * 0.07), TUNE.playerSpeed * TUNE.enemyMaxSpdRatio);
          var wob = e.kind === 'goblin' ? Math.sin(e.t * 3.4) * 0.35 : 0;
          var stopR = st.blades > 0 ? Math.max(1.0, orbitRadius() - 0.45) : 0;
          if (d > stopR + 0.22) {
            e.x += (ux * spd - uz * wob) * dt;
            e.z += (uz * spd + ux * wob) * dt;
          } else if (d < stopR - 0.45) {
            e.x -= ux * spd * 0.7 * dt;
            e.z -= uz * spd * 0.7 * dt;
          } else {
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
            if (!e.flashing) { e.flashing = true; restoreFlashMesh(m, bossWhiteM); }
          } else {
            if (e.flashing) { e.flashing = false; restoreFlashMesh(m, null); }
            if (m.scale.x !== 1) m.scale.setScalar(1);
          }
          /* bl2: 라운드 체력바 빌보드 + 피격 시 표시 */
          if (ud.hpBar) {
            var hb = ud.hpBar;
            var hr = clamp(e.hp / e.maxHp, 0, 1);
            hb.grp.visible = hr < 0.999 || e.hitT > 0;
            if (hb.grp.visible) {
              _hq.copy(m.quaternion).invert().multiply(camera.quaternion);
              hb.grp.quaternion.copy(_hq);
              hb.fill.scale.x = Math.max(0.001, hr);
              hb.fill.position.x = -(1 - hr) * 0.475;
              hb.fill.material.color.setHex(hr > 0.5 ? 0x5fe08f : hr > 0.25 ? 0xffc83d : 0xff5a6a);
            }
          }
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
        var magnet = st.magnetT > 0;
        for (var i = pickups.length - 1; i >= 0; i--) {
          var u = pickups[i];
          u.t += dt;
          var d = Math.sqrt(d2(u.x, u.z, p.x, p.z));
          var pullR = magnet ? 46 : 3.6;
          if (d < pullR && d > 0.01) {
            var strength = magnet ? 26 : 7;
            var k = clamp((1 - d / pullR) * strength * dt + (magnet ? 0.08 : 0), 0, magnet ? 0.5 : 0.4);
            u.x = lerp(u.x, p.x, k);
            u.z = lerp(u.z, p.z, k);
          }
          if (u.pop < 1) { u.pop = Math.min(1, u.pop + dt * 4.5); u.mesh.scale.setScalar(0.25 + 0.75 * u.pop); }
          u.mesh.position.set(u.x, 0.95 + Math.sin(u.t * 3) * 0.12, u.z);
          u.core.rotation.y += dt * 2.4;
          u.core.rotation.x += dt * 1.1;
          /* bl2: 반짝임 스파클 · 자석 흡수 트레일 */
          var sp1 = u.mesh.userData.sp1, sp2 = u.mesh.userData.sp2;
          if (sp1) {
            sp1.position.set(Math.cos(u.t * 3.1) * 0.62, 0.18 + Math.sin(u.t * 5.2) * 0.22, Math.sin(u.t * 3.1) * 0.62);
            sp1.scale.setScalar(0.3 + 0.2 * Math.abs(Math.sin(u.t * 6.5)));
          }
          if (sp2) {
            sp2.position.set(Math.cos(-u.t * 4.3 + 1.2) * 0.5, -0.05 + Math.sin(u.t * 4.4) * 0.18, Math.sin(-u.t * 4.3 + 1.2) * 0.5);
            sp2.scale.setScalar(0.24 + 0.16 * Math.abs(Math.sin(u.t * 5.1 + 1.4)));
          }
          if (magnet && d < pullR && Math.random() < dt * 24) {
            fx.burst(u.x, 0.95, u.z, pickupColor(u.type), 1, 0.8, { gravity: 0, life: 0.35, max: 0.16 });
          }
          if (u.mesh.userData.plate) {
            u.mesh.userData.plate.lookAt(camera.position.x, u.mesh.position.y, camera.position.z);
          }
          if (d < 1.05) {
            collect(u);
            pickups.splice(i, 1);
          }
        }
      }

      /* ── 가시 함정 ──────────────────────────── */
      function updateTraps(dt) {
        var st = state;
        var p = st.player;
        for (var i = 0; i < traps.length; i++) {
          var tr = traps[i];
          tr.t += dt;
          var cyc = tr.t % 3.4;
          var targetY = -0.75;
          if (cyc < 2.0) {
            targetY = -0.75;
            tr.warn.material.opacity = 0;
            tr.state = 'idle';
          } else if (cyc < 2.45) {
            targetY = -0.75;
            tr.warn.material.opacity = 0.25 + 0.35 * Math.abs(Math.sin(cyc * 26));
            tr.state = 'warn';
          } else if (cyc < 3.05) {
            targetY = 0.12;
            tr.warn.material.opacity = 0.55;
            tr.state = 'up';
          } else {
            targetY = -0.75;
            tr.warn.material.opacity = 0;
            tr.state = 'idle';
          }
          tr.spikes.position.y = lerp(tr.spikes.position.y, targetY, 1 - Math.pow(0.0005, dt));
          if (tr.state === 'up') {
            var dd2 = Math.min(
              d2(p.x, p.z, tr.x + 0.5, tr.z + 0.5), d2(p.x, p.z, tr.x - 0.5, tr.z - 0.5),
              d2(p.x, p.z, tr.x + 0.5, tr.z - 0.5), d2(p.x, p.z, tr.x - 0.5, tr.z + 0.5), d2(p.x, p.z, tr.x, tr.z)
            );
            if (dd2 < 1.05 * 1.05) {
              if (st.invuln <= 0) {
                damagePlayer();
                popText('가시 함정!', '#ff6a80', tr.x, tr.z);
              }
            }
          }
        }
      }

      /* ── 검의 제단 ──────────────────────────── */
      function updateShrines(dt) {
        var st = state;
        var p = st.player;
        for (var i = 0; i < shrines.length; i++) {
          var s = shrines[i];
          s.t += dt;
          s.blade.rotation.y += dt * 1.6;
          s.blade.position.y = 1.25 + Math.sin(s.t * 2) * 0.12;
          s.beam.material.opacity = 0.12 + Math.sin(s.t * 3) * 0.05;
          if (s.cd > 0) {
            s.cd -= dt;
            s.blade.visible = false;
            s.beam.material.opacity = 0.03;
            continue;
          }
          s.blade.visible = true;
          if (d2(p.x, p.z, s.x, s.z) < 1.8 * 1.8) {
            gainBlade(2, true);
            s.cd = 26;
            popText('🗡 검의 제단! +2 칼날', '#9ff6ff', s.x, s.z);
            fx.burst(s.x, 1.4, s.z, 0x7df3ff, 16, 6, { gravity: 1, life: 0.9 });
          }
        }
      }

      /* ── 칼날 0개일 때 안전 장치: 맵에 칼날 드랍 ─── */
      function updateNoBladeDrop(dt) {
        var st = state;
        if (st.blades > 0) { st.noneBladeT = 0; st.noneBladeWarned = false; return; }
        st.noneBladeT += dt;
        if (st.noneBladeT > 1.2) {
          st.noneBladeT = 0;
          var active = pickups.filter(function (p) { return p.type === 'blade'; }).length;
          if (active < 4) {
            var p = st.player;
            var a = rand(0, TAU), r = rand(3.5, 7.5);
            var x = clamp(p.x + Math.cos(a) * r, MAP.x0 + 2, MAP.x1 - 2);
            var z = clamp(p.z + Math.sin(a) * r, MAP.z0 + 2, MAP.z1 - 2);
            if (!blockedAt(x, z, 0.7)) {
              spawnPickup('blade', x, z);
              if (!st.noneBladeWarned) {
                st.noneBladeWarned = true;
                banner('칼날 아이템을 주워 재장착!', 'warn', 1.8);
              }
            }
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
        if (st.magnetT > 0) st.magnetT = Math.max(0, st.magnetT - dt);
        if (st.boostT > 0) st.boostT = Math.max(0, st.boostT - dt);

        updatePlayer(dt);
        updateOrbit(dt);
        updateEnemies(dt);
        updateBoss(dt);
        updateShocks(dt);
        updatePickups(dt);
        updateTraps(dt);
        updateShrines(dt);
        updateNoBladeDrop(dt);
        updateElementAttacks(dt);
        updateBolts(dt);
        updateArcs(dt);

        // 폭발 배럴 퓨즈 (트리거된 배럴만 카운트다운)
        for (var i = 0; i < barrels.length; i++) {
          var b = barrels[i];
          if (b.alive && b.fuse >= 0) {
            b.fuse -= dt;
            b.spark.visible = Math.floor(st.time * 30) % 2 === 0;
            b.mesh.position.x = b.x + rand(-0.05, 0.05);
            b.mesh.scale.setScalar(1 + Math.sin(st.time * 40) * 0.05);
            if (b.fuse <= 0) explodeBarrel(b);
          }
        }

        updateWaves(dt);
        bladeHits();
        fx.update(dt);
        updateFx2(dt);
        if (st.banner) {
          st.bannerT += dt;
          if (st.bannerT > st.banner.dur) { st.banner = null; hideBanner(); }
        }
      }

      /* ── 카메라 (플레이어 추적) ──────────────── */
      function updateCamera(dt) {
        var st = state;
        var p = st.player;
        camShake = Math.max(0, camShake - dt * 2.4);
        // 부드러운 추적 (플레이어 중심 + 약간 앞쪽)
        var tx = p.x + p.vx * 0.18;
        var tz = p.z + p.vz * 0.18;
        var k = 1 - Math.pow(0.0015, dt);
        camX = lerp(camX, tx, k);
        camZ = lerp(camZ, tz, k);
        // 맵 밖이 너무 보이지 않게 카메라 범위 제한
        camX = clamp(camX, MAP.x0 + 9, MAP.x1 - 9);
        camZ = clamp(camZ, MAP.z0 + 7, MAP.z1 - 7 - 2);
        var sh = camShake;
        /* bl2: 방향성 화면 흔들림 (충격 방향 편향 + 감쇠) */
        camera.position.set(
          camX + rand(-sh, sh) * 0.4 + shakeBX * sh * 0.6,
          13.5 + rand(-sh, sh) * 0.3,
          camZ + 20 + rand(-sh, sh) * 0.4 + shakeBZ * sh * 0.6
        );
        camera.lookAt(camX, 1.6, camZ - 3);
        for (var i = 0; i < clouds.length; i++) {
          clouds[i].position.x += dt * (0.5 + i * 0.06);
          if (clouds[i].position.x > 140) clouds[i].position.x = -140;
        }
        /* bl2: 반딧불 부유 */
        for (var fi = 0; fi < fireflies.length; fi++) {
          var fly = fireflies[fi];
          fly.ph += dt * fly.sp;
          fly.s.position.set(fly.bx + Math.cos(fly.ph) * 2.2, fly.by + Math.sin(fly.ph * 1.7) * 0.45, fly.bz + Math.sin(fly.ph * 0.8) * 2.2);
          fly.s.material.opacity = 0.35 + 0.35 * Math.abs(Math.sin(fly.ph * 2.3));
        }
        if (world.userData.monGem) {
          world.userData.monGem.rotation.y += dt * 1.4;
          world.userData.monGem.position.y = 4.8 + Math.sin(st.time * 2) * 0.15;
        }
      }

      /* ── 미니맵 ─────────────────────────────── */
      function drawMinimap() {
        var st = state;
        if (!st) return;
        var W = miniCanvas.width, H = miniCanvas.height;
        var pad = 10;
        function mx(x) { return pad + (x - MAP.x0) / MAP_W * (W - pad * 2); }
        function mz(z) { return pad + (z - MAP.z0) / MAP_D * (H - pad * 2); }
        miniCtx.clearRect(0, 0, W, H);
        // 배경 + 경계
        miniCtx.fillStyle = 'rgba(16,26,52,.85)';
        miniCtx.fillRect(pad, pad, W - pad * 2, H - pad * 2);
        miniCtx.strokeStyle = 'rgba(125,243,255,.55)';
        miniCtx.lineWidth = 3;
        miniCtx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);
        // 함정
        for (var t = 0; t < traps.length; t++) {
          var tr = traps[t];
          miniCtx.fillStyle = tr.state === 'up' ? '#ff4d5d' : (tr.state === 'warn' ? 'rgba(255,120,90,.8)' : 'rgba(255,90,90,.35)');
          miniCtx.fillRect(mx(tr.x) - 4, mz(tr.z) - 4, 8, 8);
        }
        // 배럴
        for (var b = 0; b < barrels.length; b++) {
          var ba = barrels[b];
          if (!ba.alive) continue;
          miniCtx.fillStyle = ba.fuse >= 0 ? '#fff2a0' : '#ff9a3c';
          miniCtx.beginPath(); miniCtx.arc(mx(ba.x), mz(ba.z), 4, 0, TAU); miniCtx.fill();
        }
        // 제단
        for (var s = 0; s < shrines.length; s++) {
          var sh = shrines[s];
          miniCtx.fillStyle = sh.cd > 0 ? 'rgba(125,243,255,.25)' : '#7df3ff';
          miniCtx.save();
          miniCtx.translate(mx(sh.x), mz(sh.z));
          miniCtx.rotate(Math.PI / 4);
          miniCtx.fillRect(-5, -5, 10, 10);
          miniCtx.restore();
        }
        // 아이템
        for (var i = 0; i < pickups.length; i++) {
          var u = pickups[i];
          miniCtx.fillStyle = u.type === 'blade' ? '#9ff6ff' : u.type === 'magnet' ? '#c58bff' : u.type === 'boost' ? '#7dffb0' : u.type === 'heal' ? '#5fe08f' : u.type === 'radius' ? '#ffc83d' : '#ff5ad8';
          miniCtx.beginPath(); miniCtx.arc(mx(u.x), mz(u.z), u.type === 'blade' ? 5 : 3.4, 0, TAU); miniCtx.fill();
        }
        // 적
        for (var e = 0; e < enemies.length; e++) {
          var en = enemies[e];
          if (en.dead) continue;
          miniCtx.fillStyle = en.kind === 'saw' || en.kind === 'shield' ? '#ffb020' : '#ff5a6a';
          miniCtx.beginPath(); miniCtx.arc(mx(en.x), mz(en.z), 3.6, 0, TAU); miniCtx.fill();
        }
        // 보스
        if (st.boss && !st.boss.dead) {
          miniCtx.fillStyle = '#ff2d55';
          miniCtx.beginPath(); miniCtx.arc(mx(st.boss.x), mz(st.boss.z), 8, 0, TAU); miniCtx.fill();
          miniCtx.strokeStyle = '#fff'; miniCtx.lineWidth = 2; miniCtx.stroke();
        }
        // 플레이어 (시야 사각형 + 점)
        var p = st.player;
        miniCtx.fillStyle = 'rgba(255,255,255,.08)';
        miniCtx.fillRect(mx(camX) - (W - pad * 2) * 0.16, mz(camZ) - (H - pad * 2) * 0.24, (W - pad * 2) * 0.32, (H - pad * 2) * 0.44);
        miniCtx.fillStyle = '#ffffff';
        miniCtx.beginPath(); miniCtx.arc(mx(p.x), mz(p.z), 5.5, 0, TAU); miniCtx.fill();
        miniCtx.strokeStyle = '#22e3ff'; miniCtx.lineWidth = 2.5; miniCtx.stroke();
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
        moveEl.textContent = st.boostT > 0 ? '⚡ ' + Math.ceil(st.boostT) + '초' : '기본';
        magnetEl.textContent = st.magnetT > 0 ? '🧲 ' + Math.ceil(st.magnetT) + '초' : 'OFF';
        maxEl.textContent = Math.max(st.bestBlades, storedBest) + '개';
        buffMagnetEl.classList.toggle('on', st.magnetT > 0);
        buffBoostEl.classList.toggle('on', st.boostT > 0);
        noBladesEl.classList.toggle('on', st.blades === 0 && st.status === 'playing');
        for (var ei = 0; ei < ELEM_ORDER.length; ei++) {
          var ek = ELEM_ORDER[ei];
          var chip = elemChipEls[ek];
          if (!chip) continue;
          var on = st.elems.indexOf(ek) >= 0;
          var cnt = 0;
          if (on) {
            for (var bi = 0; bi < bladeMeshes.length; bi++) {
              if (bladeMeshes[bi].userData && bladeMeshes[bi].userData.type === ek) cnt++;
            }
          }
          chip.textContent = on ? (ELEM[ek].em + ' ' + ELEM[ek].name + (cnt ? ' ×' + cnt : '')) : ('🔒 ' + ELEM[ek].name);
          chip.classList.toggle('on', on);
        }
        unlockEl.classList.toggle('show', st.unlockT > st.time);
      }

      /* ── 프레임 ─────────────────────────────── */
      function frame(ts) {
        if (destroyed) return;
        var dt = Math.min(0.05, (ts - lastTs) / 1000 || 0);
        if (!lastTs) dt = 0;
        lastTs = ts;
        /* bl2: 미세 히트스톱 (보스·대형 적 처치/크리티컬 순간 짧게 감속) */
        if (state.hitstop > 0) {
          state.hitstop = Math.max(0, state.hitstop - dt);
          dt *= 0.12;
        }
        if (state.status === 'playing') {
          update(dt);
        } else {
          state.time += dt;
          fx.update(dt);
          updateOrbit(dt);
          updateShocks(dt);
          updateFx2(dt);
        }
        updateCamera(dt);
        renderer.render(scene, camera);
        drawMinimap();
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
        for (var q = 0; q < bolts.length; q++) scene.remove(bolts[q].mesh || bolts[q].grp);
        bolts.length = 0;
        for (var ar = 0; ar < arcs.length; ar++) scene.remove(arcs[ar].grp);
        arcs.length = 0;
        if (state && state.boss) dropBossWarn(state.boss);
        for (var b = 0; b < bladeMeshes.length; b++) scene.remove(bladeMeshes[b]);
        bladeMeshes.length = 0;
        bladeAge.length = 0;
        bladePos.length = 0;
        if (state && state.boss && state.boss.mesh) scene.remove(state.boss.mesh);
        barrels.forEach(function (b) {
          if (!b.alive) { b.alive = true; world.add(b.mesh); }
          b.fuse = -1;
          b.mesh.position.set(b.x, 0, b.z);
          b.mesh.scale.setScalar(1);
          b.spark.visible = true;
        });
        shrines.forEach(function (s) { s.cd = 0; s.blade.visible = true; });
        traps.forEach(function (tr) { tr.t = rand(0, 3.4); tr.warn.material.opacity = 0; tr.spikes.position.y = -0.75; tr.state = 'idle'; });
        fx.clear();
        /* bl2: 타격감 이펙트 풀 초기화 */
        for (var ri = 0; ri < rings.length; ri++) { rings[ri].mesh.visible = false; ringPool.push(rings[ri].mesh); }
        rings.length = 0;
        for (var si = 0; si < sparks.length; si++) { sparks[si].spr.visible = false; sparkPool.push(sparks[si].spr); }
        sparks.length = 0;
        for (var gi = 0; gi < heroGhosts.length; gi++) { heroGhosts[gi].spr.visible = false; ghostPool.push(heroGhosts[gi].spr); }
        heroGhosts.length = 0;
        for (var mi = 0; mi < expMotes.length; mi++) { expMotes[mi].visible = false; motePool.push(expMotes[mi]); }
        expMotes.length = 0;
        if (flashEl) flashEl.classList.remove('on');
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
        applyElems();
        unlockEl.classList.remove('show');
        unlockEl.innerHTML = '';
        hero.position.set(state.player.x, 0, state.player.z);
        hero.rotation.y = state.player.face;
        hero.visible = true;
        camShake = 0;
        camX = state.player.x;
        camZ = state.player.z;
        for (var i = 0; i < 3; i++) {
          var m = buildBlade(state.elems[i % state.elems.length]);
          m.scale.setScalar(0.15);
          m.userData.cd = 0.5 + i * 0.25;
          scene.add(m);
          bladeMeshes.push(m);
          bladeAge.push(0);
        }
        recordBest();
        startWave();
      }
      function gameOver() {
        var st = state;
        SND.play('gameover');
        st.status = 'over';
        st.hp = 0;
        hideBanner();
        for (var q = 0; q < bolts.length; q++) scene.remove(bolts[q].mesh || bolts[q].grp);
        bolts.length = 0;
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
          '개 · 스테이지 ' + st.stage + ' · 배럴 ' + st.barrelsBroken + '개 폭발';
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
        var w = wrap.clientWidth || 640;
        var h = wrap.clientHeight || Math.round(w * 9 / 16);
        renderer.setSize(w, h, false);
        canvas.style.width = '100%';
        canvas.style.height = '100%';
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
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
