/* 동구 아케이드 — 게임 29: 🧟 동구 좀비 로드 (차고 업그레이드 · 11종 차량 · 무기 5종 · 좀비 돌파) */
(function () {
  'use strict';

  var Arcade = window.Arcade;
  if (!Arcade) return;
  var SND = window.DGSound || { play: function () {} };
  var TEST_HOOK = (typeof window !== 'undefined' && window.__ZR_TEST_HOOK__ === true);

  /* ── 전용 스타일 주입 (style.css 충돌 방지) ─────────────────────── */
  (function injectStyle() {
    if (typeof document === 'undefined' || document.getElementById('zr-style')) return;
    var st = document.createElement('style');
    st.id = 'zr-style';
    st.textContent = [
      '.theme-zombieroad{background:radial-gradient(circle at 50% 42%, #b9f5cf 0%, #2e8a68 34%, #4b2470 70%, #140c2a 100%)}',
      '.zr-root{width:100%;display:flex;flex-direction:column;align-items:center;gap:10px}',
      '.zr-stage-wrap{position:relative;width:100%;max-width:960px;aspect-ratio:960/540;border-radius:16px;overflow:hidden;',
      '  border:4px solid #180f2e;box-shadow:0 0 0 2px rgba(255,210,90,.34),0 16px 34px rgba(0,0,0,.55);background:#070a18;touch-action:none}',
      '.zr-canvas{width:100%;height:100%;display:block;touch-action:none;cursor:crosshair}',
      '.zr-banner{position:absolute;left:50%;top:17%;transform:translate(-50%,-50%) scale(.88);z-index:8;pointer-events:none;opacity:0;',
      '  font-weight:900;font-size:clamp(17px,3.4vw,36px);letter-spacing:.02em;color:#ffe27a;text-align:center;white-space:nowrap;',
      '  text-shadow:0 3px 0 rgba(0,0,0,.88),0 0 18px rgba(255,180,40,.75);transition:opacity .18s ease,transform .18s ease}',
      '.zr-banner.show{opacity:1;transform:translate(-50%,-50%) scale(1)}',
      '.zr-banner.bad{color:#ff7488;text-shadow:0 3px 0 rgba(0,0,0,.88),0 0 18px rgba(255,60,90,.75)}',
      '.zr-banner.good{color:#8dffb8;text-shadow:0 3px 0 rgba(0,0,0,.88),0 0 18px rgba(60,255,150,.75)}',
      '.zr-wxbadge{position:absolute;left:50%;top:7px;transform:translateX(-50%);z-index:7;pointer-events:none;display:flex;align-items:center;gap:4px;',
      '  padding:2px 10px;border-radius:999px;background:rgba(8,12,30,.72);border:1.5px solid rgba(255,255,255,.32);color:#eef4ff;',
      '  font-size:11px;font-weight:900;letter-spacing:.01em;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.4);backdrop-filter:blur(2px)}',
      '.zr-wxbadge b{font-weight:900;color:#ffe27a}',
      '.zr-wxbtns{display:flex;gap:3px;flex-wrap:wrap}',
      '.zr-wxbtn{flex:1 1 0;min-width:46px;min-height:30px;padding:2px 3px;border-radius:8px;border:1.6px solid rgba(140,170,255,.36);background:rgba(255,255,255,.07);',
      '  color:#dbe4ff;font-size:9.5px;font-weight:900;cursor:pointer;white-space:nowrap;line-height:1.15}',
      '.zr-wxbtn.is-active{background:linear-gradient(180deg,#9df3c0 0%,#27c47a 60%,#128f57 100%);color:#04200f;border-color:#d8ffe8}',
      '.zr-fire.is-empty{filter:grayscale(.55);opacity:.72}',
      '.zr-armor-sect .zr-part{background:rgba(120,170,255,.08)}',
      '.zr-touch{position:absolute;left:0;right:0;bottom:6px;z-index:9;display:flex;justify-content:space-between;align-items:flex-end;gap:6px;padding:0 8px;pointer-events:none}',
      '.zr-tbtn{pointer-events:auto;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;',
      '  display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;',
      '  min-height:48px;min-width:78px;padding:5px 9px;font-size:12px;font-weight:900;border-radius:12px;line-height:1.05;white-space:nowrap;',
      '  border:2px solid rgba(255,255,255,.42);background:rgba(14,18,44,.74);color:#eef3ff;box-shadow:0 3px 0 rgba(0,0,0,.6);backdrop-filter:blur(2px);cursor:pointer}',
      '.zr-tbtn .zr-tl{display:block;font-size:12px;font-weight:900;letter-spacing:.01em;line-height:1.1}',
      '.zr-tbtn .zr-tk{display:block;font-family:var(--mono);font-size:9px;font-weight:900;line-height:1.2;padding:1px 5px;border-radius:5px;background:rgba(0,0,0,.42);border:1px solid rgba(255,255,255,.38);color:#fff}',
      '.zr-tbtn:active,.zr-tbtn.is-down{transform:translateY(2px);box-shadow:0 1px 0 rgba(0,0,0,.6);filter:brightness(1.18)}',
      '.zr-gas{background:linear-gradient(180deg,#ffe88f 0%,#ffb52e 55%,#ef8a12 100%);color:#241302;border-color:#fff0c0;min-width:84px}',
      '.zr-boost{background:linear-gradient(180deg,#a8f0ff 0%,#28b6ff 55%,#1474e0 100%);color:#04182e;border-color:#c9f6ff}',
      '.zr-brake{background:rgba(170,36,58,.86);color:#fff;border-color:rgba(255,170,180,.6)}',
      '.zr-fire{background:rgba(64,34,16,.86);color:#ffd98a;border-color:rgba(255,190,100,.6)}',
      '.zr-shop{background:linear-gradient(180deg,#f0c6ff 0%,#a66bff 52%,#6f3ad6 100%);color:#1a0838;border-color:#f2dcff;min-width:84px}',
      '.zr-ov{position:absolute;inset:0;z-index:12;display:none;align-items:center;justify-content:center;padding:8px;overflow:auto;pointer-events:none;',
      '  background:radial-gradient(circle at 50% 45%, rgba(10,14,40,.42), rgba(3,4,12,.76));backdrop-filter:blur(1px);-webkit-backdrop-filter:blur(1px)}',
      '.zr-ov.show{display:flex;animation:fadeIn .18s ease}',
      '.zr-ov-card{pointer-events:auto;width:min(100%,430px);text-align:center;background:linear-gradient(180deg,#181d42 0%,#0d1128 100%);border:2px solid #ffd66b;border-radius:16px;',
      '  padding:14px 14px 12px;box-shadow:0 12px 30px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.14);color:#fff}',
      '.zr-ov-card h3{margin:0 0 3px;font-size:clamp(17px,2.6vw,24px);font-weight:900;color:#ffe27a;letter-spacing:-.02em;text-shadow:0 0 14px rgba(255,200,61,.4)}',
      '.zr-ov-card.clear{border-color:#7dffb4;box-shadow:0 12px 30px rgba(0,0,0,.55),0 0 26px rgba(60,255,150,.28),inset 0 1px 0 rgba(255,255,255,.14)}',
      '.zr-ov-card.clear h3{color:#9dffc2;text-shadow:0 0 14px rgba(60,255,150,.5)}',
      '.zr-ov-card.bad{border-color:#ff6b7d}',
      '.zr-ov-card.bad h3{color:#ff8a9b;text-shadow:0 0 14px rgba(255,80,110,.45)}',
      '.zr-ovsub{margin:0 0 8px;font-size:12px;color:#cfd9ff;line-height:1.5}',
      '.zr-ovsub b{color:#ffe27a}',
      '.zr-ovcar{display:inline-block;margin:0 0 7px;padding:4px 10px;border-radius:999px;background:rgba(255,255,255,.1);border:1px solid rgba(160,190,255,.35);font-size:11.5px;font-weight:800;color:#e7eeff}',
      '.zr-ovtip{margin:0 0 9px;font-size:11px;color:#b7c4ec;line-height:1.6;word-break:keep-all}',
      '.zr-ovtip b{color:#ffe27a}',
      '.zr-bigbtn{min-height:46px;min-width:180px;font-size:16px;font-weight:900;padding:8px 22px;border-radius:12px}',
      '.zr-rgrid{display:grid;grid-template-columns:repeat(2,1fr);gap:5px;margin:0 0 8px}',
      '.zr-rgrid div{background:rgba(255,255,255,.08);border:1px solid rgba(160,190,255,.28);border-radius:10px;padding:4px 6px;text-align:center}',
      '.zr-rgrid span{display:block;font-size:9.5px;font-weight:800;color:#9fb0dd;letter-spacing:.03em}',
      '.zr-rgrid b{display:block;font-family:var(--mono);font-size:15px;font-weight:900;color:#ffe27a}',
      '.zr-ov-card .ov-actions{display:flex;gap:6px;justify-content:center;flex-wrap:wrap;margin-top:2px}',
      '.zr-ov-card .ov-actions .btn{min-height:40px;font-size:12px;padding:6px 10px;flex:1 1 auto}',
      '.zr-ov-card .new-record{display:inline-block;margin:0 0 6px;padding:2px 10px;border-radius:999px;background:#ffd23d;color:#3a1a04;font-size:11.5px;font-weight:900}',
      '.zr-panel{width:100%;max-width:960px;display:flex;flex-direction:column;gap:5px}',
      '.zr-panel.is-shopmode{border:2px solid #ffd23d !important;border-radius:12px;background:rgba(9,15,45,.72);padding:6px;box-shadow:0 0 0 2px rgba(255,210,61,.55),0 0 22px rgba(255,190,40,.55),inset 0 1px 0 rgba(255,255,255,.16) !important;animation:zrShopGlow .85s ease-in-out infinite alternate}',
      '@keyframes zrShopGlow{from{box-shadow:0 0 0 2px rgba(255,210,61,.5),0 0 12px rgba(255,190,40,.35),inset 0 1px 0 rgba(255,255,255,.16)}to{box-shadow:0 0 0 3px rgba(255,232,130,.95),0 0 30px rgba(255,200,50,.72),inset 0 1px 0 rgba(255,255,255,.2)}}',
      '.zr-shopbanner{display:none;flex-direction:column;align-items:center;justify-content:center;gap:1px;text-align:center;padding:5px 6px;border-radius:9px;font-size:10.5px;font-weight:900;line-height:1.3;color:#2a1502;background:linear-gradient(180deg,#fff3a8 0%,#ffd23d 55%,#ffab1f 100%);border:2px solid #fff8d0;box-shadow:0 2px 0 #8a4a00;letter-spacing:.01em}',
      '.zr-shopbanner small{font-size:8.5px;font-weight:800;color:#5a3404;line-height:1.3}',
      '.zr-panel.is-shopmode .zr-shopbanner{display:flex}',
      '.zr-panel.is-shopmode .zr-go{background:linear-gradient(180deg,#b6ffd6 0%,#38e58f 55%,#12a05e 100%) !important;border-color:#e2ffe9 !important;color:#032615 !important}',
      '.zr-toprow{display:flex;gap:4px;align-items:center}',
      '.zr-stages{display:flex;gap:3px;flex:1 1 auto;min-width:0}',
      '.zr-stagebtn{flex:1 1 0;min-width:0;min-height:30px;border-radius:8px;font-size:9.5px;font-weight:900;padding:2px 1px;line-height:1.12;cursor:pointer;',
      '  border:2px solid #253066;background:#eef1ff;color:#1c2258;box-shadow:0 2px 0 #10174d}',
      '.zr-stagebtn.is-active{background:linear-gradient(180deg,#ffe88f 0%,#ffb52e 55%,#ef8a12 100%);border-color:#fff0c0;color:#241302;box-shadow:0 2px 0 #8a4a00}',
      '.zr-stagebtn:disabled{opacity:.5;filter:grayscale(.6);cursor:not-allowed}',
      '.zr-wallet{font-family:var(--mono);font-weight:900;font-size:11px;color:#3a1c04;background:linear-gradient(180deg,#ffe88f,#ffc83d);border:2px solid #fff0c0;',
      '  border-radius:999px;padding:3px 7px;white-space:nowrap;box-shadow:0 2px 0 #8a4a00}',
      '.zr-go{width:100%;min-height:36px;font-size:13.5px;font-weight:900;border-radius:10px;padding:4px 8px}',
      '.zr-restartbtn{width:100%;min-height:28px;font-size:10px;font-weight:900;border-radius:8px;padding:3px 8px;background:rgba(255,60,90,.16);border:1.5px solid rgba(255,120,140,.55);color:#ffc2cc;box-shadow:none;cursor:pointer}',
      '.zr-restartbtn[hidden]{display:none}',
      '.zr-tabs{display:flex;gap:3px}',
      '.zr-tab{flex:1 1 0;min-width:0;min-height:32px;border-radius:9px;border:2px solid #253066;background:#eef1ff;color:#25306a;font-weight:900;font-size:10px;padding:2px 1px;cursor:pointer;box-shadow:0 2px 0 #10174d;white-space:nowrap;letter-spacing:-.02em}',
      '.zr-tab.is-active{background:linear-gradient(180deg,#9df3c0 0%,#27c47a 60%,#128f57 100%);color:#04200f;border-color:#d8ffe8;box-shadow:0 2px 0 #075632}',
      '.zr-tabbody{display:flex;flex-direction:column;gap:5px;background:rgba(9,15,45,.6);border:2px solid rgba(140,170,255,.3);border-radius:10px;padding:6px 6px;',
      '  box-shadow:inset 0 1px 0 rgba(160,200,255,.14)}',
      '.zr-sect{display:flex;flex-direction:column;gap:4px}',
      '.zr-secttitle{display:flex;align-items:center;justify-content:space-between;gap:4px;font-size:10px;font-weight:900;color:#9fd8ff;letter-spacing:.02em;padding:0 1px}',
      '.zr-secttitle small{font-size:8.5px;color:#8ea2d6;font-weight:700}',
      '.zr-famhead{font-size:9.5px;font-weight:900;color:#ffe27a;padding:1px 1px 0;display:flex;justify-content:space-between;align-items:center;gap:4px}',
      '.zr-famhead small{color:#93a6da;font-size:8px;font-weight:700;white-space:nowrap}',
      '.zr-carlist{display:flex;flex-direction:column;gap:3px}',
      '.zr-car{display:flex;align-items:center;gap:4px;width:100%;text-align:left;padding:4px 5px;border-radius:8px;cursor:pointer;',
      '  border:1.5px solid rgba(140,170,255,.26);background:rgba(255,255,255,.06);color:#eef3ff}',
      '.zr-car .zr-ce{font-size:15px;line-height:1;width:19px;text-align:center;flex:0 0 19px}',
      '.zr-car .zr-ci{flex:1 1 auto;min-width:0}',
      '.zr-car .zr-ci b{display:block;font-size:10.5px;font-weight:900;line-height:1.22}',
      '.zr-car .zr-ci small{display:block;font-size:8.5px;color:#93a6da;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.zr-car .zr-ct{flex:0 0 auto;font-size:8.5px;font-weight:900;padding:2px 5px;border-radius:999px;white-space:nowrap;background:rgba(255,255,255,.12);color:#cfdaff}',
      '.zr-car.is-sel{border-color:#ffd66b;background:rgba(255,210,90,.14);box-shadow:0 0 0 1px rgba(255,214,107,.4) inset}',
      '.zr-car.is-sel .zr-ct{background:#ffd23d;color:#3a1a04}',
      '.zr-car.is-owned .zr-ct{background:rgba(52,245,165,.22);color:#b8ffe0;border:1px solid rgba(52,245,165,.5)}',
      '.zr-car.is-locked{opacity:.62}',
      '.zr-car.is-locked .zr-ct{background:rgba(255,255,255,.1);color:#b9c6ee}',
      '.zr-car.is-next .zr-ct{background:linear-gradient(180deg,#ffe88f,#ffc83d);color:#3a1a04}',
      '.zr-stats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:3px 7px;padding:4px 6px;border-radius:8px;background:rgba(0,0,0,.22);border:1px solid rgba(140,170,255,.2)}',
      '.zr-stat{display:flex;flex-direction:column;gap:1px}',
      '.zr-stat span{display:flex;justify-content:space-between;gap:3px;font-size:8px;font-weight:800;color:#a9b8e4;white-space:nowrap}',
      '.zr-stat span b{color:#eef3ff;font-family:var(--mono)}',
      '.zr-bar{height:5px;border-radius:999px;background:rgba(255,255,255,.12);overflow:hidden}',
      '.zr-bar i{display:block;height:100%;border-radius:999px;background:linear-gradient(90deg,#33e08a,#9dff6a)}',
      '.zr-bar.b2 i{background:linear-gradient(90deg,#38b6ff,#8de6ff)}',
      '.zr-bar.b3 i{background:linear-gradient(90deg,#ffb52e,#ffe27a)}',
      '.zr-bar.b4 i{background:linear-gradient(90deg,#ff5c7a,#ff9a6a)}',
      '.zr-part{display:flex;align-items:center;gap:5px;padding:4px 5px;border-radius:9px;background:rgba(255,255,255,.06);border:1.5px solid rgba(140,170,255,.24)}',
      '.zr-part .zr-pi{font-size:16px;flex:0 0 20px;text-align:center}',
      '.zr-part .zr-pm{flex:1 1 auto;min-width:0}',
      '.zr-part .zr-pm b{display:block;font-size:10px;font-weight:900;color:#eef3ff}',
      '.zr-part .zr-pm small{display:block;font-size:8.5px;color:#93a6da;line-height:1.3;word-break:keep-all}',
      '.zr-pips{display:flex;gap:2px;margin-top:2px}',
      '.zr-pips i{width:13px;height:5px;border-radius:3px;background:rgba(255,255,255,.16)}',
      '.zr-pips i.on{background:linear-gradient(90deg,#ffd23d,#ff9f1c);box-shadow:0 0 6px rgba(255,200,61,.6)}',
      '.zr-buy{flex:0 0 auto;min-height:30px;padding:3px 6px;border-radius:8px;border:2px solid #fff0c0;cursor:pointer;font-size:9px;font-weight:900;line-height:1.12;white-space:nowrap;',
      '  background:linear-gradient(180deg,#ffe88f 0%,#ffc83d 50%,#ff9f1c 100%);color:#2a1502;box-shadow:0 2px 0 #8a4a00}',
      '.zr-buy:active{transform:translateY(2px);box-shadow:0 1px 0 #8a4a00}',
      '.zr-buy:disabled{filter:grayscale(.8);opacity:.55;cursor:not-allowed;box-shadow:0 2px 0 #333}',
      '.zr-buy.on{background:linear-gradient(180deg,#a6ffd0 0%,#2fe08e 55%,#129a5c 100%);border-color:#d8ffe8;color:#032615;box-shadow:0 2px 0 #075632}',
      '.zr-itemwrap{display:flex;flex-direction:column;gap:3px}',
      '.zr-cardbtn{display:block;width:100%;flex:1 1 auto;min-width:0;text-align:left;background:transparent;border:0;padding:0;color:inherit;font:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}',
      '.zr-cardbtn:active{filter:brightness(1.18)}',
      '.zr-part{position:relative}',
      '.zr-part.is-view,.zr-wpn.is-view,.zr-car.is-view{border-color:#ffd66b;box-shadow:0 0 0 1px rgba(255,214,107,.45) inset}',
      '.zr-detail{display:flex;flex-direction:column;gap:4px;padding:6px 7px;border-radius:9px;background:linear-gradient(180deg,rgba(255,214,107,.16),rgba(255,214,107,.06));border:1.5px solid #ffd66b;box-shadow:0 0 12px rgba(255,200,61,.18)}',
      '.zr-dhead{display:flex;align-items:center;justify-content:space-between;gap:4px;font-size:10.5px;font-weight:900;color:#ffe27a}',
      '.zr-dhead small{font-size:8.5px;color:#d6dfff;font-weight:800}',
      '.zr-dclose{flex:0 0 auto;width:22px;height:22px;border-radius:7px;border:1.5px solid rgba(255,255,255,.35);background:rgba(255,255,255,.1);color:#fff;font-size:10px;font-weight:900;cursor:pointer;line-height:1;padding:0}',
      '.zr-ddesc{margin:0;font-size:8.8px;color:#c9d4f5;line-height:1.4;word-break:keep-all}',
      '.zr-drows{display:flex;flex-direction:column;gap:2px}',
      '.zr-drow{display:flex;align-items:center;justify-content:space-between;gap:4px;font-size:8.8px;font-weight:800;color:#b9c6ee;padding:1px 4px;border-radius:5px;background:rgba(0,0,0,.22)}',
      '.zr-drow b{font-family:var(--mono);font-weight:900;color:#eef3ff;white-space:nowrap}',
      '.zr-drow b i{font-style:normal;color:#8dffb8}',
      '.zr-drow b em{font-style:normal;color:#ffd66b}',
      '.zr-dfoot{display:flex;align-items:center;gap:4px;flex-wrap:wrap}',
      '.zr-dfoot .zr-buy{flex:1 1 auto;min-height:32px;font-size:10px}',
      '.zr-short{width:100%;font-size:9px;font-weight:900;color:#ffe27a;background:rgba(255,120,40,.16);border:1px dashed rgba(255,190,90,.6);border-radius:6px;padding:3px 5px;line-height:1.35;text-align:center}',
      '.zr-dnote{font-size:9px;font-weight:800;color:#ffb3bf}',
      '.zr-tabtip{margin:0;font-size:8.5px;color:#ffd66b;text-align:center;font-weight:800;line-height:1.35}',
      '.zr-paints{display:flex;gap:13px 3px;flex-wrap:wrap}',
      '.zr-paint{width:31px;height:24px;border-radius:7px;border:2px solid rgba(255,255,255,.35);cursor:pointer;padding:0;position:relative;box-shadow:0 2px 0 rgba(0,0,0,.4)}',
      '.zr-paint.is-active{border-color:#ffd66b;box-shadow:0 0 0 2px rgba(255,214,107,.55),0 2px 0 rgba(0,0,0,.4)}',
      '.zr-paint small{position:absolute;left:0;right:0;bottom:-11px;font-size:7.5px;color:#b9c6ee;font-weight:800;white-space:nowrap}',
      '.zr-paintrow{padding-bottom:11px}',
      '.zr-wpn{display:flex;align-items:flex-start;gap:5px;padding:4px 5px;border-radius:9px;background:rgba(255,255,255,.06);border:1.5px solid rgba(140,170,255,.24)}',
      '.zr-wpn.is-eq{border-color:#ffd66b;background:rgba(255,210,90,.12)}',
      '.zr-wpn .zr-wi{font-size:16px;flex:0 0 20px;text-align:center}',
      '.zr-wpn .zr-wm{flex:1 1 auto;min-width:0}',
      '.zr-wpn .zr-wm b{display:block;font-size:10px;font-weight:900;color:#eef3ff}',
      '.zr-wpn .zr-wm small{display:block;font-size:8.5px;color:#93a6da;line-height:1.32;word-break:keep-all}',
      '.zr-wpn .zr-wbtns{display:flex;flex-direction:column;gap:3px;flex:0 0 auto}',
      '.zr-toggle{width:100%;min-height:30px;padding:3px 6px;border-radius:9px;border:2px solid rgba(140,170,255,.4);background:rgba(255,255,255,.08);color:#dbe4ff;font-size:9.5px;font-weight:900;cursor:pointer}',
      '.zr-toggle.on{border-color:#8dffb8;background:rgba(52,245,165,.18);color:#b8ffe0}',
      '.zr-reset{align-self:center;margin-top:1px;min-height:28px;padding:3px 10px;border-radius:999px;border:1.5px solid rgba(255,120,140,.5);background:rgba(255,60,90,.12);color:#ffb3bf;font-size:9.5px;font-weight:800;cursor:pointer}',
      '.zr-hint{margin:0;font-size:9.5px;color:#c3cff2;line-height:1.45;text-align:center;padding:0 2px}',
      '.zr-hint b{color:#ffe27a}',
      '@media (max-width:680px){',
      '  body.in-game #game-view:has(.zr-root) .hud .pill{padding:3px 6px;min-width:0}',
      '  body.in-game #game-view:has(.zr-root) .hud .pill .lbl{font-size:8.5px}',
      '  body.in-game #game-view:has(.zr-root) .hud .pill .val{font-size:13px}',
      '  .zr-touch{gap:3px;padding:0 4px;bottom:5px}',
      '  .zr-tbtn{flex:1 1 0;min-height:42px;min-width:0;padding:3px 1px;font-size:9.5px;border-radius:9px;gap:1px}',
      '  .zr-tbtn .zr-tl{font-size:9.5px}',
      '  .zr-tbtn .zr-tk{font-size:7.5px;padding:0 3px;border-radius:4px}',
      '  .zr-gas,.zr-shop{min-width:0}',
      '  .zr-ov{padding:5px}',
      '  .zr-ov-card{padding:8px 9px 8px;border-radius:12px}',
      '  .zr-ov-card h3{font-size:15px;margin-bottom:2px}',
      '  .zr-ovsub{font-size:10.5px;margin-bottom:4px}',
      '  .zr-ovcar{font-size:10px;padding:2px 8px;margin-bottom:4px}',
      '  .zr-ovtip{display:none}',
      '  .zr-bigbtn{min-height:38px;min-width:140px;font-size:14px;padding:5px 16px}',
      '  .zr-rgrid{gap:3px;margin-bottom:5px}',
      '  .zr-rgrid div{padding:3px 4px}',
      '  .zr-rgrid span{font-size:8px}',
      '  .zr-rgrid b{font-size:12px}',
      '  .zr-ov-card .ov-actions .btn{min-height:34px;font-size:10.5px;padding:4px 7px}',
      '  .zr-ov-card .new-record{margin-bottom:4px;font-size:10px}',
      '  .zr-hint{font-size:10px}',
      '  .zr-tab{font-size:11px;padding:2px 2px}',
      '  .zr-shopbanner{font-size:12px;padding:6px 8px}',
      '  .zr-shopbanner small{font-size:9.5px}',
      '  .zr-wxbadge{font-size:9.5px;padding:1px 7px;top:5px}',
      '  .zr-wxbtn{font-size:9px;min-height:28px;min-width:40px}',
      '}',
      '@media (min-width:860px){',
      '  body.in-game #game-view:has(.zr-root) .mame-marquee{display:none}',
      '  body.in-game #game-view:has(.zr-root) .mame-cab{margin-top:4px;padding:6px 8px 6px}',
      '  body.in-game #game-view:has(.zr-root) .mame-screen{padding:6px 8px 8px}',
      '  body.in-game #game-view:has(.zr-root) .game-head{margin:0 0 2px}',
      '  body.in-game #game-view:has(.zr-root) .game-head .sub{display:none}',
      '  body.in-game #game-view:has(.zr-root) .hud{margin-bottom:2px;padding:2px 0}',
      '  body.in-game #game-view:has(.zr-root) .page{padding:0 6px 4px;max-width:none}',
      '  body.in-game .zr-root{display:grid;grid-template-columns:minmax(0,1fr) clamp(210px,16vw,250px);',
      '    grid-template-rows:auto auto auto auto;align-content:start;align-items:start;gap:8px 10px;width:100%;max-width:none;margin:0}',
      '  body.in-game .zr-stage-wrap{grid-column:1;grid-row:1 / span 4;margin:0 auto;max-width:min(100%,calc((100dvh - 205px) * 1.7778))}',
      '  body.in-game .zr-panel{grid-column:2;grid-row:1;width:100%;max-width:none;max-height:calc(100dvh - 200px);overflow-y:auto;',
      '    background:rgba(9,15,45,.55);border:2px solid rgba(140,170,255,.3);border-radius:12px;padding:6px 6px;',
      '    box-shadow:inset 0 1px 0 rgba(160,200,255,.16);gap:5px;scrollbar-width:thin}',
      '  body.in-game .zr-root > #game-guide.one-line{display:none}',
      '  body.in-game #game-view:has(.zr-root){--game-w:calc((100dvh - 205px) * 1.7778 + clamp(210px,16vw,250px) + 10px)}',
      '  body.in-game.game-zoomed .zr-stage-wrap, body.in-game #game-view:fullscreen .zr-stage-wrap{max-width:min(100%,calc((100dvh - 110px) * 1.7778))}',
      '  body.in-game.game-zoomed .zr-panel, body.in-game #game-view:fullscreen .zr-panel{max-height:calc(100dvh - 145px)}',
      '}'
    ].join('\n');
    document.head.appendChild(st);
  })();

  /* ── 유틸 ───────────────────────────────────────────────────────── */
  var TAU = Math.PI * 2;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(t) { return t * t * (3 - 2 * t); }
  function sign(v) { return v < 0 ? -1 : 1; }
  function hash1(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function makeRng(seed) {
    var s = (seed >>> 0) || 1;
    return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  }
  function fmtNum(n) { return Arcade.fmtNumber(Math.round(n)); }

  /* ── 상수 ───────────────────────────────────────────────────────── */
  var W = 960, H = 540;
  var PPM = 30;                 /* 1m = 30px */
  var START_X = 3 * PPM;        /* 3m 지점 출발 */
  var GRAV = 1800;              /* px/s² */
  var DT = 1 / 60;
  var FONT = '"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",system-ui,sans-serif';

  /* ── 도색 6종 ───────────────────────────────────────────────────── */
  var PAINTS = {
    red:    { name: '빨강',   main: '#df3a3a', light: '#ff8f7a', dark: '#8b1b24', rim: '#ffd28a' },
    blue:   { name: '파랑',   main: '#2f7cf6', light: '#8fd4ff', dark: '#123a8f', rim: '#bfe6ff' },
    yellow: { name: '노랑',   main: '#f2bd2a', light: '#fff08a', dark: '#966408', rim: '#fff7c2' },
    black:  { name: '검정',   main: '#2c313d', light: '#77819a', dark: '#0c0f17', rim: '#8f9ab5' },
    camo:   { name: '군용카모', main: '#5d6d3b', light: '#93a761', dark: '#2d381d', rim: '#c9d69a' },
    metal:  { name: '메탈릭', main: '#b7c2d1', light: '#ffffff', dark: '#586377', rim: '#eef6ff' }
  };
  var PAINT_ORDER = ['red', 'blue', 'yellow', 'black', 'camo', 'metal'];

  /* ── 시간대·날씨 4종 (낮 / 밤 / 눈 / 비) ─────────────────────────── */
  var WEATHERS = {
    day: {
      id: 'day', icon: '☀️', name: '황폐한 낮', short: '낮', celestial: 'sun',
      sky: [[0, '#2b1958'], [0.28, '#6e2c58'], [0.52, '#c9553a'], [0.72, '#f58a3c'], [0.88, '#ffbe5c'], [1, '#ffe09a']],
      stars: 0, cloud: 'rgba(84,36,58,', cloudA: 0.5,
      far: '#5a2f4c', farRim: 'rgba(255,170,110,.42)', winA: 'rgba(255,214,130,', winB: 'rgba(255,160,90,', winMin: 0.86,
      mid: '#40203a', viaduct: '#341a34', haze: '255,130,60', hazeA: 0.2,
      near: '#261326', nearWin: 'rgba(255,190,110,', lamp: '255,196,110',
      ground: ['#8a5636', '#542e2a', '#22121a'], road: '#5c4450', roadEdge: '#ffd38a', dirt: '#8a5a3a', dirtEdge: '#ffc182',
      rampDash: '#ffcf3d', snow: false, wet: false, rainFx: false, snowFx: false, lightning: false,
      headlight: 0.6, fog: null, meter: 'rgba(255,220,160,.9)'
    },
    night: {
      id: 'night', icon: '🌙', name: '달빛 밤', short: '밤', celestial: 'moon',
      sky: [[0, '#04071a'], [0.32, '#0b1538'], [0.56, '#1e1f52'], [0.74, '#3c2356'], [0.86, '#6a2f4a'], [1, '#8a3e3e']],
      stars: 1, cloud: 'rgba(16,20,48,', cloudA: 0.5,
      far: '#0d1535', farRim: 'rgba(96,116,196,.35)', winA: 'rgba(255,205,110,', winB: 'rgba(255,160,80,', winMin: 0.8,
      mid: '#0a1128', viaduct: '#0c1430', haze: '255,110,60', hazeA: 0.14,
      near: '#060a18', nearWin: 'rgba(255,190,110,', lamp: '255,210,120',
      ground: ['#3e2f44', '#241a2e', '#0b0814'], road: '#3d4460', roadEdge: '#99a4c8', dirt: '#5d4834', dirtEdge: '#b48c5c',
      rampDash: '#ffcf3d', snow: false, wet: false, rainFx: false, snowFx: false, lightning: false,
      headlight: 1.15, fog: null, meter: 'rgba(200,225,255,.9)'
    },
    snow: {
      id: 'snow', icon: '❄️', name: '눈보라', short: '눈', celestial: null,
      sky: [[0, '#5b6f8c'], [0.4, '#8497b0'], [0.72, '#b4c2d4'], [1, '#dbe5f0']],
      stars: 0, cloud: 'rgba(210,222,238,', cloudA: 0.5,
      far: '#6c7e98', farRim: 'rgba(240,248,255,.5)', winA: 'rgba(255,225,150,', winB: 'rgba(255,180,100,', winMin: 0.86,
      mid: '#5a6c88', viaduct: '#4d5e78', haze: '210,228,246', hazeA: 0.24,
      near: '#31405a', nearWin: 'rgba(255,224,160,', lamp: '255,225,160',
      ground: ['#e6eef8', '#98a8c0', '#3a4862'], road: '#7d8ba3', roadEdge: '#ffffff', dirt: '#c9d6e6', dirtEdge: '#ffffff',
      rampDash: '#ffb52e', snow: true, wet: false, rainFx: false, snowFx: true, lightning: false,
      headlight: 1.05, fog: 'rgba(228,238,250,.18)', meter: 'rgba(40,56,86,.9)'
    },
    rain: {
      id: 'rain', icon: '🌧️', name: '폭우', short: '비', celestial: null,
      sky: [[0, '#0c1626'], [0.4, '#18293d'], [0.72, '#27405a'], [1, '#3b566e']],
      stars: 0, cloud: 'rgba(12,22,34,', cloudA: 0.62,
      far: '#15263a', farRim: 'rgba(140,190,230,.3)', winA: 'rgba(255,214,130,', winB: 'rgba(255,160,90,', winMin: 0.84,
      mid: '#0f1d30', viaduct: '#122238', haze: '120,170,210', hazeA: 0.14,
      near: '#091322', nearWin: 'rgba(255,200,130,', lamp: '200,225,255',
      ground: ['#33455c', '#1d2c40', '#0a1220'], road: '#3a4d66', roadEdge: '#9fc4e2', dirt: '#3c4a56', dirtEdge: '#8fb4c9',
      rampDash: '#ffcf3d', snow: false, wet: true, rainFx: true, snowFx: false, lightning: true,
      headlight: 1.2, fog: 'rgba(120,156,190,.14)', meter: 'rgba(210,232,255,.9)'
    }
  };
  var WEATHER_ORDER = ['day', 'night', 'snow', 'rain'];

  /* ── 장갑 3부위 (앞·옆·뒤) — 모든 차량 공용 업그레이드 ───────────── */
  var ARMOR_PARTS = [
    { id: 'front', icon: '🛡️', name: '앞쪽 장갑', desc: '가시 강철 범퍼 · 정면 충돌 피해 -15%/Lv · 돌파력 +10%/Lv', color: 'b1' },
    { id: 'side', icon: '🛡️', name: '옆 장갑', desc: '사이드 강철 플레이트 · 매달린 좀비·측면 피해 -15%/Lv', color: 'b2' },
    { id: 'rear', icon: '🛡️', name: '뒤쪽 장갑', desc: '리어 가드 · 착지·후방 피해 -15%/Lv', color: 'b3' }
  ];
  var ARMOR_COSTS = [180, 420, 800, 1400, 2200];

  /* ── 3계열 11종 차량 ─────────────────────────────────────────────── */
  /* maxSpeed: px/s · accel: px/s² · grip: 마찰계수 · hp/연료/부스트: 기본값 · hitPower: 돌파력 */
  var FAMILIES = [
    { id: 'speed', label: '🏍️ 속도·승용 계열', sub: '빠르고 날렵하게', ids: ['moto', 'sedan', 'suv', 'muscle', 'super'] },
    { id: 'truck', label: '🚚 화물·트럭 계열', sub: '내구·돌파력 강함', ids: ['pickup', 'truck', 'bigtruck'] },
    { id: 'mil', label: '🛡️ 군용·장갑 계열', sub: '초강력 장갑·포격', ids: ['jeep', 'apc', 'tank'] }
  ];
  var VEHICLES = {
    moto: {
      id: 'moto', name: '오토바이', emoji: '🏍️', family: 'speed', cost: 0, tier: 1, shape: 'moto',
      tag: '가볍고 빠른 시작 차량', len: 96, wb: 66, wheelR: 15, axleY: 12, restExt: 9, mass: 0.8,
      bodyH: 26, cargoH: 0, maxSpeed: 800, accel: 790, grip: 1.06, hp: 70, fuel: 100, burn: 1.0,
      hitPower: 26, boost: 60, boostMul: 1.0, winch: 1
    },
    sedan: {
      id: 'sedan', name: '승용차', emoji: '🚗', family: 'speed', cost: 350, tier: 2, shape: 'sedan',
      tag: '균형 잡힌 승용차', len: 152, wb: 100, wheelR: 18, axleY: 13, restExt: 10, mass: 1.0,
      bodyH: 42, cargoH: 0, maxSpeed: 920, accel: 730, grip: 1.10, hp: 120, fuel: 115, burn: 1.0,
      hitPower: 42, boost: 70, boostMul: 1.0
    },
    suv: {
      id: 'suv', name: 'SUV', emoji: '🚙', family: 'speed', cost: 900, tier: 3, shape: 'suv',
      tag: '험지에 강한 SUV', len: 168, wb: 110, wheelR: 21, axleY: 14, restExt: 11, mass: 1.25,
      bodyH: 50, cargoH: 0, maxSpeed: 960, accel: 770, grip: 1.20, hp: 160, fuel: 130, burn: 1.0,
      hitPower: 56, boost: 75, boostMul: 1.0
    },
    muscle: {
      id: 'muscle', name: '머슬카', emoji: '🏎️', family: 'speed', cost: 1900, tier: 4, shape: 'muscle',
      tag: '폭발적인 배기량', len: 178, wb: 116, wheelR: 19, axleY: 13, restExt: 10, mass: 1.12,
      bodyH: 42, cargoH: 0, maxSpeed: 1160, accel: 1000, grip: 1.16, hp: 150, fuel: 120, burn: 1.05,
      hitPower: 66, boost: 90, boostMul: 1.08
    },
    super: {
      id: 'super', name: '슈퍼카', emoji: '🚀', family: 'speed', cost: 4200, tier: 5, shape: 'super',
      tag: '최고속도 끝판왕', len: 182, wb: 120, wheelR: 18, axleY: 12, restExt: 9, mass: 1.0,
      bodyH: 36, cargoH: 0, maxSpeed: 1360, accel: 1210, grip: 1.28, hp: 150, fuel: 118, burn: 1.05,
      hitPower: 72, boost: 105, boostMul: 1.16
    },
    pickup: {
      id: 'pickup', name: '소형 화물차', emoji: '🛻', family: 'truck', cost: 600, tier: 2, shape: 'pickup',
      tag: '짐칸에 장비를 싣는 화물차', len: 170, wb: 112, wheelR: 20, axleY: 14, restExt: 11, mass: 1.35,
      bodyH: 44, cargoH: 16, maxSpeed: 850, accel: 700, grip: 1.20, hp: 195, fuel: 138, burn: 1.0,
      hitPower: 72, boost: 65, boostMul: 0.95
    },
    truck: {
      id: 'truck', name: '중형트럭', emoji: '🚚', family: 'truck', cost: 1600, tier: 3, shape: 'truck',
      tag: '묵직한 내구와 돌파력', len: 218, wb: 142, wheelR: 24, axleY: 16, restExt: 12, mass: 2.0,
      bodyH: 60, cargoH: 20, maxSpeed: 800, accel: 640, grip: 1.30, hp: 280, fuel: 165, burn: 1.0,
      hitPower: 106, boost: 60, boostMul: 0.9
    },
    bigtruck: {
      id: 'bigtruck', name: '대형트럭', emoji: '🚛', family: 'truck', cost: 3600, tier: 4, shape: 'bigtruck',
      tag: '철벽 같은 대형 트럭', len: 258, wb: 170, wheelR: 28, axleY: 18, restExt: 13, mass: 2.8,
      bodyH: 74, cargoH: 26, maxSpeed: 790, accel: 560, grip: 1.36, hp: 400, fuel: 200, burn: 1.0,
      hitPower: 152, boost: 55, boostMul: 0.85
    },
    jeep: {
      id: 'jeep', name: '소형 군용차', emoji: '🪖', family: 'mil', cost: 1100, tier: 2, shape: 'jeep',
      tag: '거친 지형용 군용 4WD', len: 160, wb: 104, wheelR: 20, axleY: 14, restExt: 11, mass: 1.3,
      bodyH: 44, cargoH: 0, maxSpeed: 900, accel: 745, grip: 1.36, hp: 200, fuel: 132, burn: 1.0,
      hitPower: 72, boost: 70, boostMul: 1.0
    },
    apc: {
      id: 'apc', name: '장갑차', emoji: '🛡️', family: 'mil', cost: 2600, tier: 3, shape: 'apc',
      tag: '장갑으로 감싼 6륜 장갑차', len: 214, wb: 138, wheelR: 24, axleY: 16, restExt: 12, mass: 2.3,
      bodyH: 52, cargoH: 0, maxSpeed: 860, accel: 700, grip: 1.50, hp: 330, fuel: 160, burn: 1.0,
      hitPower: 132, boost: 65, boostMul: 0.95
    },
    tank: {
      id: 'tank', name: '탱크', emoji: '💣', family: 'mil', cost: 5500, tier: 4, shape: 'tank',
      tag: '무엇이든 밀어붙이는 전차', len: 254, wb: 164, wheelR: 27, axleY: 17, restExt: 12, mass: 3.2,
      bodyH: 56, cargoH: 0, maxSpeed: 820, accel: 630, grip: 1.72, hp: 520, fuel: 190, burn: 0.95,
      hitPower: 225, boost: 60, boostMul: 0.9
    }
  };
  var VEH_ORDER = ['moto', 'sedan', 'suv', 'muscle', 'super', 'pickup', 'truck', 'bigtruck', 'jeep', 'apc', 'tank'];

  /* ── 부품 4종 (5단계 강화) ───────────────────────────────────────── */
  var PART_COSTS = [160, 360, 700, 1200, 1900];
  var PARTS = [
    { id: 'engine', icon: '⚙️', name: '엔진 / 변속기', desc: '최고속도 +8% · 등판 가속 +14% (단계당)', color: 'b3' },
    { id: 'wheels', icon: '🛞', name: '바퀴 / 서스펜션', desc: '접지력 +10% · 충격 흡수 · 험지 안정 (단계당)', color: 'b2' },
    { id: 'boost', icon: '💨', name: '부스터', desc: '니트로 용량 +25% · 점프 추진력 +22% (단계당)', color: 'b1' },
    { id: 'armor', icon: '🛡️', name: '장갑 / 연료탱크', desc: '내구도 +22% · 연료량 +16% (단계당)', color: 'b4' }
  ];
  var PART_MAX = 5;

  /* ── 무기 5종 (해금 + 3단계 강화) ─────────────────────────────────── */
  var WEAPONS = {
    rifle: {
      id: 'rifle', icon: '🔫', name: '소총', kind: 'bullet', cost: 200,
      range: 440, rate: 6.5, dmg: 17, projSpeed: 1650, spread: 0.025, sfx: 'gun', spin: false, ammo: 70,
      desc: '빠른 연사와 안정적인 사거리. 기본 사격 무기.', stat: '연사 6.5/s · 피해 17 · 사거리 440'
    },
    vulcan: {
      id: 'vulcan', icon: '⚙️', name: '발칸 (개틀링)', kind: 'bullet', cost: 800,
      range: 470, rate: 27, dmg: 9, projSpeed: 1850, spread: 0.085, sfx: 'gun', spin: true, ammo: 240,
      desc: '쉘을 쏟아내는 6연장 개틀링. 좀비 무리에 압도적.', stat: '연사 27/s · 피해 9 · 사거리 470'
    },
    flamer: {
      id: 'flamer', icon: '🔥', name: '화염방사기', kind: 'flame', cost: 1500,
      range: 250, rate: 0, dmg: 64, projSpeed: 0, spread: 0.42, sfx: 'whoosh', spin: false, ammo: 120, drain: 13,
      desc: '전방 부채꼴로 불길을 뿜어 뭉친 좀비를 태운다.', stat: '초당 피해 64 · 사거리 250'
    },
    cannon: {
      id: 'cannon', icon: '💥', name: '대포', kind: 'shell', cost: 2600,
      range: 640, rate: 1.0, dmg: 125, aoe: 112, projSpeed: 1080, spread: 0.02, sfx: 'cannon', spin: false, ammo: 9,
      desc: '폭발 탄환으로 한 방에 여러 좀비를 날린다. 반동 주의.', stat: '연사 1.0/s · 폭발 피해 125 · 범위 112'
    },
    missile: {
      id: 'missile', icon: '🚀', name: '유도 미사일', kind: 'missile', cost: 4200,
      range: 780, rate: 0.85, dmg: 185, aoe: 125, projSpeed: 620, spread: 0.05, sfx: 'missile', spin: false, ammo: 6,
      desc: '좀비를 스스로 추적해 폭발하는 유도탄.', stat: '연사 0.85/s · 폭발 피해 185 · 범위 125'
    }
  };
  var WEAPON_ORDER = ['rifle', 'vulcan', 'flamer', 'cannon', 'missile'];
  var WEAPON_MAX = 3;
  function weaponUpgradeCost(id, nextLvl) {
    var c = WEAPONS[id].cost;
    return Math.round(c * (nextLvl === 2 ? 0.8 : 1.4));
  }
  function weaponAmmoMax(id, lvl) {
    var w = WEAPONS[id]; if (!w) return 0;
    return Math.round((w.ammo || 0) * (1 + 0.5 * (Math.max(1, lvl || 1) - 1)));
  }

  /* ── 좀비 4종 ───────────────────────────────────────────────────── */
  var ZTYPES = {
    walker: { id: 'walker', name: '일반 좀비', hp: 32, speed: 42, dps: 4, reward: 3, r: 16, h: 50, crush: 230, shake: 380, crushMul: 1.0, crushDmg: 1.1, gem: 0 },
    runner: { id: 'runner', name: '러너 좀비', hp: 24, speed: 155, dps: 3.5, reward: 5, r: 15, h: 48, crush: 250, shake: 420, crushMul: 1.0, crushDmg: 1.0, gem: 0 },
    brute:  { id: 'brute',  name: '아머 좀비', hp: 170, speed: 52, dps: 12, reward: 15, r: 26, h: 84, crush: 480, shake: 600, crushMul: 0.55, crushDmg: 5.5, gem: 1, armored: true },
    alpha:  { id: 'alpha',  name: '알파 좀비', hp: 520, speed: 66, dps: 22, reward: 80, r: 34, h: 118, crush: 640, shake: 760, crushMul: 0.32, crushDmg: 10, gem: 1, armored: true, boss: true }
  };

  /* ── 부서지는 장애물 3종 ─────────────────────────────────────────── */
  var OBST_KINDS = {
    crate: { id: 'crate', name: '나무 상자', w: 48, h: 42, hp: 62, coins: 4 },
    wire:  { id: 'wire',  name: '철조망 바리케이드', w: 66, h: 36, hp: 52, coins: 3 },
    drum:  { id: 'drum',  name: '드럼통', w: 32, h: 46, hp: 40, coins: 3 }
  };

  /* ── 스테이지 3종 ───────────────────────────────────────────────── */
  var STAGES = [
    { n: 1, goalM: 1500, seed: 2911, clearBonus: 150, wave: { runner: 0.16, brute: 0.0, alpha: 0 }, speedMul: 1.0, gap: [190, 240], rampRise: [85, 100], hill: [70, 110] },
    { n: 2, goalM: 2500, seed: 2922, clearBonus: 300, wave: { runner: 0.24, brute: 0.09, alpha: 0 }, speedMul: 1.12, gap: [270, 330], rampRise: [95, 112], hill: [95, 140] },
    { n: 3, goalM: 4000, seed: 2933, clearBonus: 500, wave: { runner: 0.30, brute: 0.15, alpha: 0 }, speedMul: 1.25, gap: [330, 410], rampRise: [102, 124], hill: [110, 165] }
  ];

  /* ── 저장 ───────────────────────────────────────────────────────── */
  var SAVE_KEY = 'zombieroad_save';
  var BEST_KEY = 'best_zombieroad';

  function defaultSave() {
    var w = {};
    WEAPON_ORDER.forEach(function (id) { w[id] = { owned: false, lvl: 0 }; });
    return {
      coins: 0,
      owned: ['moto'],
      car: 'moto',
      parts: { engine: 0, wheels: 0, boost: 0, armor: 0 },
      armorParts: { front: 0, side: 0, rear: 0 },
      paint: 'red',
      weapons: w,
      weapon: null,
      autoFire: true,
      stage: 1,
      unlockedStage: 1,
      stats: { 1: { best: 0, clears: 0 }, 2: { best: 0, clears: 0 }, 3: { best: 0, clears: 0 } },
      runs: 0,
      day: 0,
      weather: 'auto',
      bgm: true
    };
  }
  function loadSave() {
    var d = defaultSave();
    var raw = null;
    try { raw = Arcade.storage.get(SAVE_KEY, null); } catch (e) { raw = null; }
    if (!raw || typeof raw !== 'object') return d;
    var s = raw;
    d.coins = Math.max(0, Math.floor(Number(s.coins) || 0));
    if (Array.isArray(s.owned)) {
      var owned = s.owned.filter(function (id) { return !!VEHICLES[id]; });
      if (owned.indexOf('moto') < 0) owned.unshift('moto');
      d.owned = owned;
    }
    if (VEHICLES[s.car] && d.owned.indexOf(s.car) >= 0) d.car = s.car;
    if (s.parts && typeof s.parts === 'object') {
      PARTS.forEach(function (p) { d.parts[p.id] = clamp(Math.floor(Number(s.parts[p.id]) || 0), 0, PART_MAX); });
    }
    if (s.armorParts && typeof s.armorParts === 'object') {
      ARMOR_PARTS.forEach(function (p) { d.armorParts[p.id] = clamp(Math.floor(Number(s.armorParts[p.id]) || 0), 0, PART_MAX); });
    }
    if (PAINTS[s.paint]) d.paint = s.paint;
    if (s.weapons && typeof s.weapons === 'object') {
      WEAPON_ORDER.forEach(function (id) {
        var w = s.weapons[id];
        if (w && w.owned) { d.weapons[id].owned = true; d.weapons[id].lvl = clamp(Math.floor(Number(w.lvl) || 1), 1, WEAPON_MAX); }
      });
    }
    if (s.weapon && WEAPONS[s.weapon] && d.weapons[s.weapon].owned) d.weapon = s.weapon;
    d.autoFire = s.autoFire !== false;
    d.unlockedStage = clamp(Math.floor(Number(s.unlockedStage) || 1), 1, STAGES.length);
    d.stage = clamp(Math.floor(Number(s.stage) || 1), 1, d.unlockedStage);
    if (s.stats && typeof s.stats === 'object') {
      [1, 2, 3].forEach(function (k) {
        var st = s.stats[k];
        if (st) {
          d.stats[k].best = Math.max(0, Math.floor(Number(st.best) || 0));
          d.stats[k].clears = Math.max(0, Math.floor(Number(st.clears) || 0));
        }
      });
    }
    d.runs = Math.max(0, Math.floor(Number(s.runs) || 0));
    d.day = Math.max(0, Math.floor(Number(s.day) || 0));
    if (s.weather === 'auto' || WEATHERS[s.weather]) d.weather = s.weather;
    d.bgm = s.bgm !== false;
    return d;
  }
  function saveGame() {
    try { Arcade.storage.set(SAVE_KEY, save); } catch (e) {}
  }
  var save = loadSave();

  function bestOverall() {
    return Math.max(save.stats[1].best || 0, save.stats[2].best || 0, save.stats[3].best || 0);
  }
  function recordBest(m) {
    var cur = 0;
    try { cur = Number(Arcade.storage.get(BEST_KEY, 0)) || 0; } catch (e) { cur = 0; }
    if (m > cur) {
      try { Arcade.storage.set(BEST_KEY, m); } catch (e) {}
      return true;
    }
    return false;
  }

  /* ── 현재 차량 + 부품 + 무기 실효 능력치 ────────────────────────── */
  function getStats(sv) {
    sv = sv || save;
    var v = VEHICLES[sv.car] || VEHICLES.moto;
    var p = sv.parts;
    var eng = p.engine || 0, wh = p.wheels || 0, bo = p.boost || 0, ar = p.armor || 0;
    var ap = sv.armorParts || { front: 0, side: 0, rear: 0 };
    var af = ap.front || 0, asd = ap.side || 0, arr = ap.rear || 0;
    var wdef = (sv.weapon && sv.weapons[sv.weapon] && sv.weapons[sv.weapon].owned) ? WEAPONS[sv.weapon] : null;
    var wlvl = wdef ? sv.weapons[sv.weapon].lvl : 0;
    return {
      v: v,
      maxSpeed: v.maxSpeed * (1 + 0.08 * eng),
      accel: v.accel * (1 + 0.14 * eng),
      grip: v.grip * (1 + 0.10 * wh),
      hpMax: Math.round(v.hp * (1 + 0.22 * ar)),
      fuelMax: v.fuel * (1 + 0.16 * ar),
      burn: v.burn,
      boostMax: v.boost * (1 + 0.25 * bo),
      boostAccel: 980 * (v.boostMul || 1) * (1 + 0.22 * bo),
      hitPower: v.hitPower * (1 + 0.08 * eng) * (1 + 0.10 * af),
      dmgTaken: 1 - 0.05 * ar,
      impactTaken: 1 - 0.08 * wh,
      susp: 1 + 0.07 * wh,
      armor: { front: af, side: asd, rear: arr },
      armorMax: { front: af > 0 ? 55 + 45 * af : 0, side: asd > 0 ? 55 + 45 * asd : 0, rear: arr > 0 ? 55 + 45 * arr : 0 },
      frontTaken: 1 - 0.15 * af,
      sideTaken: 1 - 0.15 * asd,
      rearTaken: 1 - 0.15 * arr,
      weapon: wdef,
      weaponLvl: wlvl,
      weaponAmmo: wdef ? weaponAmmoMax(sv.weapon, wlvl) : 0,
      weaponDmgMul: wdef ? (1 + 0.5 * (wlvl - 1)) : 1,
      weaponRateMul: wdef ? (1 + 0.3 * (wlvl - 1)) : 1
    };
  }

  /* ── 날씨 순환: 자동이면 Day·스테이지에 따라 낮→밤→눈→비 순환 ──── */
  function weatherForDay(day, stage) {
    if (save.weather && save.weather !== 'auto' && WEATHERS[save.weather]) return save.weather;
    var idx = Math.abs((Math.max(1, day) - 1) + (Math.max(1, stage) - 1)) % WEATHER_ORDER.length;
    return WEATHER_ORDER[idx];
  }
  function curWeather() {
    return WEATHERS[S.weatherId] || WEATHERS.night;
  }

  /* ── 스테이지 지형 생성 ─────────────────────────────────────────── */
  var STAGE_STEP = 10;
  var STAGE_CACHE = {};

  function buildStageData(stageIdx) {
    if (STAGE_CACHE[stageIdx]) return STAGE_CACHE[stageIdx];
    var meta = STAGES[stageIdx - 1];
    var rng = makeRng(meta.seed);
    var goalX = START_X + meta.goalM * PPM;
    var endX = goalX + 1100;
    var n = Math.ceil(endX / STAGE_STEP) + 2;
    var samples = new Float32Array(n);
    var surf = new Uint8Array(n);
    var tunnelS = new Float32Array(n); tunnelS.fill(NaN);   /* layer 1: 지하통로 바닥 */
    var deckS = new Float32Array(n); deckS.fill(NaN);       /* layer 2: 2층 고가 다리 */
    var parts = [], gaps = [], zombieSpawns = [], pickups = [], decors = [], signs = [];
    var blocks = [], obstacles = [], extraSpawns = [];
    var cur = 0, x = 0;

    function pushPart(p) { parts.push(p); }
    function flat(len, opt) { pushPart({ type: 'flat', x0: x, x1: x + len, y0: cur, opt: opt || {} }); x += len; }
    function hill(len, h) { pushPart({ type: 'hill', x0: x, x1: x + len, y0: cur, h: h, opt: {} }); x += len; }
    function bumps(len, amp, cnt) { pushPart({ type: 'bumps', x0: x, x1: x + len, y0: cur, amp: amp, cnt: cnt, opt: {} }); x += len; }
    function climb(len, h) { pushPart({ type: 'climb', x0: x, x1: x + len, y0: cur, h: h, opt: {} }); cur -= h; x += len; }
    function descend(len, h) { pushPart({ type: 'descend', x0: x, x1: x + len, y0: cur, h: h, opt: {} }); cur += h; x += len; }
    function fillLayer(arr, x0, x1, y0, y1, ease) {
      var i0 = Math.floor(x0 / STAGE_STEP), i1 = Math.ceil(x1 / STAGE_STEP);
      for (var i = Math.max(0, i0); i < i1 + 1 && i < n; i++) {
        var sx = i * STAGE_STEP;
        if (sx < x0 - 0.01 || sx > x1 + 0.01) continue;
        var t = clamp((sx - x0) / Math.max(0.001, x1 - x0), 0, 1);
        arr[i] = ease ? y0 + (y1 - y0) * smooth(t) : y0 + (y1 - y0) * t;
      }
    }
    function gapBlock(gapLen, rampRise, rampLen, drop, kind) {
      pushPart({ type: 'ramp', x0: x, x1: x + rampLen, y0: cur, rise: rampRise, opt: { lip: true } });
      x += rampLen; cur -= rampRise;
      var lip = cur;
      pushPart({ type: 'gap', x0: x, x1: x + gapLen, y0: lip, opt: { kind: kind } });
      gaps.push({ x0: x, x1: x + gapLen, lipY: lip, waterY: lip + drop + 58, farY: lip + drop, rampX0: x - rampLen, rampX1: x, kind: kind });
      x += gapLen; cur = lip + drop;
      flat(140, { landing: true, nospawn: true });
    }

    /* ── 지하통로(언더패스): 점프를 못 넘어 아래로 떨어지면 터널로 진입 ── */
    function underpassBlock() {
      var base = cur;
      var rampLen = 330 + Math.round(rng() * 40);
      var rise = 120 + Math.round(rng() * 12);
      var gapLen = 250 + Math.round(rng() * 60);
      var drop = 22 + Math.round(rng() * 16);
      var z = {
        kind: 'underpass', x0: x, base: base, rampX0: x, rampX1: x + rampLen,
        lipY: base - rise, gapX0: x + rampLen, gapX1: x + rampLen + gapLen, farY: base - rise + drop
      };
      pushPart({ type: 'ramp', x0: x, x1: x + rampLen, y0: base, rise: rise, opt: { lip: true, underpass: true } });
      x += rampLen; cur = base - rise;
      pushPart({ type: 'gap', x0: x, x1: x + gapLen, y0: cur, opt: { kind: 'underpass' } });
      x += gapLen; cur = z.farY;
      flat(200, { landing: true, nospawn: true });
      descend(390, base - cur);
      /* x = gapX1 + 590, cur = base. 터널 바닥은 여기서부터 다시 지상으로 합류 */
      var tEnter = z.x0 + 70;
      var tFloor = base + 190;
      var tFlatEnd = z.gapX1 + 650;
      var tRampLen = 430;
      var tEnd = tFlatEnd + tRampLen;
      z.t0 = tEnter; z.t1 = tEnd; z.floorY = tFloor; z.ceilY = base + 26; z.tFlatEnd = tFlatEnd; z.exitX = tEnd; z.gapEndMain = z.gapX1 + 590;
      fillLayer(tunnelS, tEnter, tFlatEnd, tFloor, tFloor, false);
      fillLayer(tunnelS, tFlatEnd, tEnd, tFloor, base, true);
      /* 다음 블록과 겹치지 않도록 터널 출구(지상 합류) 뒤로 여유 구간을 둔다 */
      if (x < tEnd + 520) flat(tEnd + 520 - x, { nospawn: true });
      z.lampXs = [];
      for (var lx = tEnter + 130; lx < tFlatEnd - 30; lx += 200) z.lampXs.push(lx);
      blocks.push(z);
      /* 지하 좀비 · 장애물 · 코인 */
      var nz = 3 + stageIdx + (rng() < 0.5 ? 1 : 0);
      for (var i = 0; i < nz; i++) {
        var zx = clamp(lerp(z.gapX0 - 40, tFlatEnd - 90, (i + 0.55) / nz) + (rng() - 0.5) * 50, tEnter + 200, tFlatEnd - 110);
        extraSpawns.push({ x: zx, layer: 1, type: rng() < 0.22 ? 'runner' : 'walker' });
      }
      obstacles.push({ x: lerp(z.gapX0, tFlatEnd, 0.40), layer: 1, kind: 'crate' });
      obstacles.push({ x: lerp(z.gapX0, tFlatEnd, 0.70), layer: 1, kind: 'drum' });
      obstacles.push({ x: lerp(z.gapX0, tFlatEnd, 0.90), layer: 1, kind: 'wire' });
      for (var ci = 0; ci < 7; ci++) {
        var cx = lerp(z.gapX0 + 30, tFlatEnd - 60, ci / 6);
        pickups.push({ x: cx, y: tFloor - 48 - Math.sin(ci * 1.3) * 7, kind: 'coin', val: 5, layer: 1, taken: false, ph: rng() * TAU });
      }
      pickups.push({ x: tFlatEnd - 150, y: tFloor - 44, kind: 'fuel', val: 0.32, layer: 1, taken: false, ph: rng() * TAU });
      decors.push({ x: z.x0 - 170, kind: 'underpasssign', s: 0 });
      decors.push({ x: z.x0 - 70, kind: 'jumpsign', s: 0 });
    }

    /* ── 2층 이중다리(고가도로): 부스트 점프로 윗길 / 그냥 가면 아랫길 ── */
    function overpassBlock() {
      var base = cur;
      var rampLen = 180, rise = 70;
      var lipX = x + rampLen, lipY = base - rise;
      var deckH = 185;
      var deckX0 = lipX + 150;
      var deckLen = 1500 + Math.round(rng() * 320);
      var deckX1 = deckX0 + deckLen;
      var deckY = base - deckH;
      var z = { kind: 'overpass', base: base, rampX0: x, rampX1: lipX, lipX: lipX, lipY: lipY, x0: deckX0, x1: deckX1, deckY: deckY, deckLen: deckLen };
      pushPart({ type: 'ramp', x0: x, x1: lipX, y0: base, rise: rise, opt: { lip: true, launch: true } });
      x = lipX; cur = lipY;
      descend(56, rise);
      var lowerEnd = deckX1 + 430;
      flat(lowerEnd - x, { nospawn: true, underDeck: true });
      fillLayer(deckS, deckX0, deckX1, deckY, deckY, false);
      blocks.push(z);
      /* 윗길 보너스: 코인·연료·좀비 조금 */
      for (var i = 0; i < 10; i++) pickups.push({ x: deckX0 + 240 + i * 46, y: deckY - 46 - Math.sin(i * 1.2) * 8, kind: 'coin', val: 5, layer: 2, taken: false, ph: rng() * TAU });
      pickups.push({ x: deckX0 + deckLen * 0.52, y: deckY - 44, kind: 'fuel', val: 0.36, layer: 2, taken: false, ph: rng() * TAU });
      for (var i2 = 0; i2 < 12; i2++) pickups.push({ x: deckX0 + 780 + i2 * 46, y: deckY - 46 - Math.sin(i2 * 1.4) * 8, kind: 'coin', val: 5, layer: 2, taken: false, ph: rng() * TAU });
      var dz = stageIdx >= 2 ? 2 : 1;
      for (var k = 0; k < dz; k++) extraSpawns.push({ x: deckX0 + deckLen * (0.34 + 0.38 * k), layer: 2, type: k === 0 ? 'walker' : 'runner' });
      /* 아랫길: 좀비 무리 + 부서지는 바리케이드 */
      var lowN = 6 + stageIdx * 2;
      for (var u = 0; u < lowN; u++) {
        var ux = deckX0 + 90 + (deckX1 - deckX0 - 180) * ((u + 0.5) / lowN) + (rng() - 0.5) * 50;
        extraSpawns.push({ x: ux, layer: 0, type: pickZType() });
      }
      var obKinds = ['wire', 'crate', 'drum'];
      var obCount = 3 + stageIdx;
      for (var oi = 0; oi < obCount; oi++) {
        var ox = deckX0 + 180 + (deckX1 - deckX0 - 360) * (oi / Math.max(1, obCount - 1)) + (rng() - 0.5) * 50;
        obstacles.push({ x: ox, layer: 0, kind: obKinds[oi % 3] });
      }
      z.pillarXs = [deckX0 + 70, deckX0 + deckLen * 0.5, deckX1 - 70];
      decors.push({ x: z.rampX0 - 170, kind: 'overpasssign', s: 0 });
      decors.push({ x: z.rampX0 - 70, kind: 'jumpsign', s: 0 });
    }

    function pickZType() {
      var r = rng(), w = meta.wave;
      if (r < w.alpha) return 'alpha';
      if (r < w.alpha + w.brute) return 'brute';
      if (r < w.alpha + w.brute + w.runner) return 'runner';
      return 'walker';
    }

    /* 첫 출발 구간 */
    flat(1150, { start: true, nospawn: true });

    var r1 = function (a, b) { return a + rng() * (b - a); };
    var margin = goalX - 900;
    var bumpStage = stageIdx;
    var pat = stageIdx === 1
      ? ['hill', 'horde', 'underpass', 'hill', 'bumps', 'horde', 'climbD', 'overpass', 'horde', 'gapJ', 'hill', 'horde', 'gapB', 'horde']
      : (stageIdx === 2
        ? ['hill', 'horde', 'underpass', 'climbD', 'bumps', 'horde', 'overpass', 'gapB', 'hill', 'horde', 'gapJ', 'climbD', 'horde', 'underpass', 'overpass']
        : ['hill', 'horde', 'underpass', 'climbD', 'overpass', 'gapB', 'bumps', 'horde', 'climbD', 'gapJ', 'hill', 'horde', 'overpass', 'underpass', 'bumps', 'horde', 'gapB']);
    var patI = 0, guard = 0;
    while (x < margin && guard++ < 200) {
      var tok = pat[patI % pat.length]; patI++;
      if (tok === 'hill') {
        var hl = 900 + rng() * 520;
        if (x + hl > margin) break;
        hill(hl, r1(meta.hill[0], meta.hill[1]));
      } else if (tok === 'horde') {
        var hlen = 900 + rng() * 380;
        if (x + hlen > margin) break;
        flat(hlen, { horde: 3 + bumpStage + Math.floor(rng() * 2) });
      } else if (tok === 'bumps') {
        var bl = 660 + rng() * 280;
        if (x + bl > margin) break;
        bumps(bl, 15 + rng() * 10, 4 + Math.floor(rng() * 3));
      } else if (tok === 'climbD') {
        var ch = (stageIdx === 1 ? 112 : stageIdx === 2 ? 158 : 205) + rng() * 22;
        var clen = 470 + rng() * 70, dlen = 420 + rng() * 120;
        if (x + clen + 420 + dlen > margin) break;
        climb(clen, ch);
        flat(380 + rng() * 160, {});
        descend(dlen, ch);
      } else if (tok === 'underpass') {
        if (x + 3100 > margin) break;
        underpassBlock();
      } else if (tok === 'overpass') {
        if (x + 2700 > margin) break;
        overpassBlock();
      } else {
        var kind = tok === 'gapB' ? 'bridge' : 'jump';
        var gl = kind === 'bridge' ? r1(meta.gap[1] - 10, meta.gap[1] + 20) : r1(meta.gap[0], meta.gap[1] - 10);
        var rl = 330 + rng() * 60, rise = r1(meta.rampRise[0], meta.rampRise[1]), drop = 18 + rng() * 30;
        if (x + rl + gl + 200 > margin) break;
        gapBlock(Math.round(gl), Math.round(rise), Math.round(rl), Math.round(drop), kind);
        if (cur > 70) climb(560, cur);
        if (cur < -200) descend(480, -cur - 40);
      }
    }

    /* 마무리 구간 + 안전지대 */
    var rest = goalX - 420 - x;
    if (rest > 260) {
      if (cur > 40) { descend(400, cur); rest -= 400; }
      flat(Math.max(200, rest * 0.55), { horde: 5 + stageIdx });
      flat(Math.max(160, rest * 0.45), { nospawn: true });
    } else {
      flat(Math.max(0, goalX - 420 - x), { nospawn: true });
    }
    /* 목표 지점 앞뒤 평지 */
    if (x < goalX - 420) flat(goalX - 420 - x, { nospawn: true });
    flat(2400, { safe: true, nospawn: true });

    var step = STAGE_STEP, total = x, count = Math.min(n, Math.ceil(total / step) + 1);
    for (var pi = 0; pi < parts.length; pi++) {
      var p = parts[pi];
      var i0 = Math.floor(p.x0 / step), i1 = Math.ceil(p.x1 / step);
      for (var i = i0; i < i1 && i < n; i++) {
        var sx = i * step;
        if (sx < p.x0 - 0.01 || sx > p.x1 + 0.01) continue;
        var t = clamp((sx - p.x0) / (p.x1 - p.x0), 0, 1);
        var y;
        if (p.type === 'flat') y = p.y0;
        else if (p.type === 'hill') y = p.y0 - p.h * (0.5 - 0.5 * Math.cos(TAU * t));
        else if (p.type === 'bumps') y = p.y0 - p.amp * Math.abs(Math.sin(Math.PI * p.cnt * t));
        else if (p.type === 'climb') y = p.y0 - p.h * smooth(t);
        else if (p.type === 'descend') y = p.y0 + p.h * smooth(t);
        else if (p.type === 'ramp') y = p.y0 - p.rise * Math.pow(t, 1.7);
        else y = p.y0 + 620;
        samples[i] = y;
        surf[i] = (p.type === 'flat' && !p.opt.landing) ? 1 : (p.type === 'flat' ? 1 : 0);
      }
    }
    var lastY = flatYOf(parts[parts.length - 1]);
    for (var k = 0; k < n; k++) {
      if (k * step > total) { samples[k] = lastY; surf[k] = 1; }
    }

    function flatYOf(p) { return p.y0; }

    /* 표본 접근 함수 (내부용) */
    function gyAt(wx) {
      var f = clamp(wx / step, 0, n - 1.001);
      var i = Math.floor(f), fr = f - i;
      return samples[i] + (samples[i + 1] - samples[i]) * fr;
    }
    function partAt(wx) {
      for (var j = 0; j < parts.length; j++) if (wx >= parts[j].x0 && wx <= parts[j].x1) return parts[j];
      return null;
    }
    function inGapX(wx) {
      for (var j = 0; j < gaps.length; j++) if (wx > gaps[j].x0 && wx < gaps[j].x1) return gaps[j];
      return null;
    }

    /* ── 좀비 배치 ── */
    var spawns = [];
    for (var q = 0; q < parts.length; q++) {
      var pp = parts[q];
      if (pp.type === 'gap' || pp.type === 'ramp') continue;
      var len = pp.x1 - pp.x0;
      if (pp.opt.horde) {
        var cnt = pp.opt.horde;
        for (var c = 0; c < cnt; c++) {
          var zx = pp.x0 + 80 + (len - 160) * ((c + 0.5) / cnt) + (rng() - 0.5) * (len / cnt) * 0.5;
          if (zx < START_X + 600 || zx > goalX - 320) continue;
          if (inGapX(zx)) continue;
          spawns.push({ x: zx, type: pickZType(), layer: 0 });
        }
      } else if (!pp.opt.nospawn && len > 420 && pp.x0 > START_X + 520 && pp.x1 < goalX - 350) {
        var lone = rng() < 0.55 ? 1 : 0;
        for (var l = 0; l < lone; l++) {
          var lx = pp.x0 + 60 + rng() * (len - 120);
          if (inGapX(lx)) continue;
          spawns.push({ x: lx, type: rng() < meta.wave.runner * 0.8 ? 'runner' : 'walker', layer: 0 });
        }
      }
    }
    for (var ex = 0; ex < extraSpawns.length; ex++) spawns.push(extraSpawns[ex]);
    /* 알파 보스 배치 */
    var bossFracs = stageIdx === 1 ? [0.62] : (stageIdx === 2 ? [0.55, 0.85] : [0.45, 0.68, 0.88]);
    for (var bi = 0; bi < bossFracs.length; bi++) {
      var bx = START_X + bossFracs[bi] * meta.goalM * PPM;
      var bestP = null, bestD = 1e9;
      for (var bj = 0; bj < parts.length; bj++) {
        var bp = parts[bj];
        if (bp.type !== 'flat' || bp.opt.safe || bp.opt.start || bp.opt.landing || bp.opt.nospawn || bp.opt.underDeck) continue;
        var bc = (bp.x0 + bp.x1) / 2, bd = Math.abs(bc - bx);
        if (bd < bestD && (bp.x1 - bp.x0) > 420) { bestD = bd; bestP = bp; }
      }
      if (bestP) {
        spawns.push({ x: clamp(bx, bestP.x0 + 140, bestP.x1 - 140), type: 'alpha', layer: 0 });
      }
    }
    spawns.sort(function (a, b) { return a.x - b.x; });
    zombieSpawns = spawns;

    /* ── 일반 도로 부서지는 장애물 배치 ── */
    for (var op = 0; op < parts.length; op++) {
      var pp2 = parts[op];
      if (pp2.type !== 'flat' || pp2.opt.start || pp2.opt.safe || pp2.opt.landing || pp2.opt.underDeck || pp2.opt.nospawn) continue;
      if (pp2.x1 - pp2.x0 < 420 || pp2.x0 < START_X + 650 || pp2.x1 > goalX - 380) continue;
      if (rng() < 0.68) {
        var ox2 = pp2.x0 + 160 + rng() * (pp2.x1 - pp2.x0 - 320);
        var ok = ['crate', 'drum', 'wire'];
        obstacles.push({ x: ox2, layer: 0, kind: ok[Math.floor(rng() * 3)] });
        if (rng() < 0.45) obstacles.push({ x: ox2 + 74 + rng() * 60, layer: 0, kind: ok[Math.floor(rng() * 3)] });
      }
    }

    /* ── 픽업(코인·연료·광물) ── */
    function addCoinRow(cx, cy, cnt) {
      for (var i = 0; i < cnt; i++) pickups.push({ x: cx + i * 40, y: cy - 44 - (Math.sin(i * 1.4) * 8), kind: 'coin', val: 3, taken: false, ph: rng() * TAU, layer: 0 });
    }
    for (var u = 0; u < parts.length; u++) {
      var up = parts[u];
      if (up.type === 'flat' && !up.opt.start && !up.opt.safe) {
        if (rng() < 0.5) {
          var rx = up.x0 + 90 + rng() * Math.max(40, (up.x1 - up.x0) - 260);
          var ry = gyAt(rx);
          addCoinRow(rx, ry, 3 + Math.floor(rng() * 3));
        }
        if (rng() < 0.30 && !up.opt.landing && !up.opt.underDeck) {
          var gx = up.x0 + 120 + rng() * Math.max(40, (up.x1 - up.x0) - 260);
          pickups.push({ x: gx, y: gyAt(gx) - 46, kind: 'gem', val: 30, taken: false, ph: rng() * TAU, layer: 0 });
        }
      } else if (up.type === 'hill') {
        var hx = (up.x0 + up.x1) / 2;
        addCoinRow(hx - 60, gyAt(hx), 4);
      } else if (up.type === 'bumps') {
        var bx2 = up.x0 + (up.x1 - up.x0) * 0.5;
        addCoinRow(bx2 - 40, gyAt(bx2), 3);
      } else if (up.type === 'gap') {
        var gg = null;
        for (var gi = 0; gi < gaps.length; gi++) if (gaps[gi].x0 === up.x0) gg = gaps[gi];
        if (gg) {
          for (var ci2 = 0; ci2 < 6; ci2++) {
            var ct = 0.12 + (ci2 / 5) * 0.76;
            var cxp = lerp(gg.x0, gg.x1, ct);
            var cyp = Math.min(gg.lipY, gg.farY) - 58 - 96 * 4 * ct * (1 - ct);
            pickups.push({ x: cxp, y: cyp, kind: 'coin', val: 3, taken: false, ph: rng() * TAU, layer: 0 });
          }
        }
      }
    }
    /* 연료통: 목표의 일정 비율 지점 평지에 배치 */
    var fuelFracs = stageIdx === 1 ? [0.30, 0.64, 0.88] : (stageIdx === 2 ? [0.24, 0.48, 0.72, 0.90] : [0.20, 0.38, 0.56, 0.74, 0.90]);
    for (var fi = 0; fi < fuelFracs.length; fi++) {
      var fx = START_X + fuelFracs[fi] * meta.goalM * PPM;
      var bestFp = null, bestFd = 1e9;
      for (var fj = 0; fj < parts.length; fj++) {
        var fp = parts[fj];
        if (fp.type !== 'flat' || fp.opt.safe || fp.opt.start || fp.opt.landing || fp.opt.underDeck) continue;
        var fcen = (fp.x0 + fp.x1) / 2, fd = Math.abs(fcen - fx);
        if (fd < bestFd && (fp.x1 - fp.x0) > 380) { bestFd = fd; bestFp = fp; }
      }
      if (bestFp) {
        var fpx = clamp(fx, bestFp.x0 + 100, bestFp.x1 - 100);
        pickups.push({ x: fpx, y: gyAt(fpx) - 40, kind: 'fuel', val: 0.36, taken: false, ph: rng() * TAU, layer: 0 });
      }
    }
    pickups.sort(function (a, b) { return a.x - b.x; });

    /* ── 장식물 ── */
    for (var di = 0; di < parts.length; di++) {
      var dp = parts[di];
      if (dp.opt && dp.opt.underDeck) continue;
      if (dp.type === 'flat') {
        if (!dp.opt.safe) {
          for (var lx2 = dp.x0 + 180; lx2 < dp.x1 - 100; lx2 += 430 + rng() * 180) {
            if (dp.opt.start && lx2 < dp.x0 + 500) continue;
            var r = rng();
            var kind = r < 0.55 ? 'lamp' : (r < 0.72 ? 'wreck' : (r < 0.86 ? 'barrel' : 'sign'));
            decors.push({ x: lx2, kind: kind, s: rng() });
          }
        }
      } else if (dp.type === 'hill' || dp.type === 'bumps' || dp.type === 'climb' || dp.type === 'descend') {
        for (var tx = dp.x0 + 90; tx < dp.x1 - 60; tx += 190 + rng() * 160) {
          if (rng() < 0.62) decors.push({ x: tx, kind: 'tree', s: rng() });
          if (rng() < 0.30) decors.push({ x: tx + 50, kind: 'rock', s: rng() });
        }
      }
    }
    for (var gii = 0; gii < gaps.length; gii++) {
      var gb = gaps[gii];
      decors.push({ x: gb.rampX0 + 40, kind: 'hazard', s: 0.5 });
      if (gb.kind === 'jump') decors.push({ x: gb.rampX0 + 4, kind: 'jumpsign', s: 0 });
    }
    /* 100m 거리 표지판 */
    for (var m = 100; m < meta.goalM; m += 100) {
      var mx = START_X + m * PPM;
      var mp = partAt(mx);
      if (!mp) continue;
      if (mp.type === 'gap') mx = mp.x1 + 60;
      if (inGapX(mx)) mx = mx + 90;
      signs.push({ x: mx, m: m, big: (m % 500 === 0) });
    }
    obstacles.sort(function (a, b) { return a.x - b.x; });
    pickups.sort(function (a, b) { return a.x - b.x; });

    var data = {
      idx: stageIdx, meta: meta, goalM: meta.goalM, goalX: goalX, endX: endX,
      step: step, n: n, samples: samples, surf: surf, tunnelS: tunnelS, deckS: deckS,
      parts: parts, gaps: gaps, blocks: blocks, obstacles: obstacles,
      zombieSpawns: zombieSpawns, pickups: pickups, decors: decors, signs: signs
    };
    STAGE_CACHE[stageIdx] = data;
    return data;
  }

  /* ── 현재 스테이지 지형 접근 (3층: 0 지상 · 1 지하통로 · 2 고가다리) ── */
  var ST = null;
  function groundAt(wx) {
    if (!ST) return 0;
    var f = clamp(wx / ST.step, 0, ST.n - 1.001);
    var i = Math.floor(f), fr = f - i;
    return ST.samples[i] + (ST.samples[i + 1] - ST.samples[i]) * fr;
  }
  function slopeAt(wx) {
    return (groundAt(wx + 7) - groundAt(wx - 7)) / 14;
  }
  /* 층별 지표면 y (그 층이 없는 구간은 NaN) */
  function layerY(layer, wx) {
    if (!ST) return 0;
    if (!layer) return groundAt(wx);
    var arr = layer === 1 ? ST.tunnelS : ST.deckS;
    if (!arr) return NaN;
    var fx = wx / ST.step;
    if (fx < 0) return NaN;
    var i = Math.floor(fx);
    if (i < 0 || i + 1 >= ST.n) return NaN;
    var a = arr[i], b = arr[i + 1];
    if (isNaN(a) && isNaN(b)) return NaN;
    if (isNaN(a)) return b;
    if (isNaN(b)) return a;
    return a + (b - a) * (fx - i);
  }
  function layerSlope(layer, wx, y) {
    var y1 = layerY(layer, wx - 7), y2 = layerY(layer, wx + 7);
    if (isNaN(y1)) y1 = y;
    if (isNaN(y2)) y2 = y;
    return (y2 - y1) / 14;
  }
  function zGy(layer, wx) {
    var y = layerY(layer || 0, wx);
    return isNaN(y) ? groundAt(wx) : y;
  }
  /* 바퀴가 붙을 지표면 결정: 현재 붙어 있는 층(Contact)을 우선 유지하고, 공중이면 위에서 착지할 수 있는 가장 높은 층을 고른다 */
  function wheelGround(wx, wy, R, curL, allowDeck) {
    var bottom = wy + R;
    var L = curL == null ? 0 : (curL | 0);
    if (L === 2 && !allowDeck) L = 0;
    var yc = layerY(L, wx);
    if (!isNaN(yc) && bottom >= yc - 6) {
      return { y: yc, layer: L, slope: layerSlope(L, wx, yc) };
    }
    var bestY = null, bestL = 0;
    var maxL = allowDeck ? 3 : 2;
    for (var k = 0; k < maxL; k++) {
      var yy = layerY(k, wx);
      if (isNaN(yy)) continue;
      if (bottom <= yy + 14) {
        if (bestY === null || yy < bestY) { bestY = yy; bestL = k; }
      }
    }
    if (bestY === null) {
      bestY = layerY(0, wx);
      if (isNaN(bestY)) bestY = groundAt(wx);
      bestL = 0;
    }
    return { y: bestY, layer: bestL, slope: layerSlope(bestL, wx, bestY) };
  }
  function waterAt(wx) {
    if (!ST) return null;
    for (var i = 0; i < ST.gaps.length; i++) {
      var g = ST.gaps[i];
      if (wx > g.x0 - 4 && wx < g.x1 + 4) return g;
    }
    return null;
  }

  /* ── 게임 상태 ──────────────────────────────────────────────────── */
  var S = {
    mounted: false, destroyed: false, mode: 'garage', shopPaused: false,
    stats: null, car: null, run: null, zombies: [], projectiles: [], particles: [],
    pickups: [], cam: { x: 0, y: 0, shake: 0, zoom: 1 },
    time: 0, lastTs: 0, rafId: 0,
    bannerTimer: 0, resetArmAt: 0, hudT: 0,
    activeTab: 'garage', turretAng: 0, aimWorld: 0, fireFlash: 0, flameOn: false, spawnBanner: 0, shopView: null,
    bossRef: null, showBossBar: false,
    weatherId: 'day', obstacles: [], lightFlash: 0, lightT: 2.5, beatBest: false, ammoEmptyShown: false
  };

  var keys = { gas: false, brake: false, boost: false, fire: false };
  var touch = { gas: false, brake: false, boost: false, fire: false };
  function inputOn(k) { return !!(keys[k] || touch[k]); }

  var els = {};

  /* ── DOM 구성 ───────────────────────────────────────────────────── */
  function buildDom(root) {
    root.innerHTML =
      '<div class="game-shell">' +
        '<div class="game-head">' +
          '<div>' +
            '<h1>🧟 동구 좀비 로드</h1>' +
            '<p class="sub">차고에서 11종 차량·부품·무기를 업그레이드해 좀비 군단을 뚫고 안전지대까지!</p>' +
          '</div>' +
          '<div class="hud">' +
            '<div class="pill hot"><span class="lbl">거리</span><span class="val" id="zr-dist">0m</span></div>' +
            '<div class="pill"><span class="lbl">연료</span><span class="val" id="zr-fuel">100%</span></div>' +
            '<div class="pill"><span class="lbl">내구도</span><span class="val" id="zr-hp">100%</span></div>' +
            '<div class="pill"><span class="lbl">코인</span><span class="val" id="zr-coins">0</span></div>' +
            '<div class="pill"><span class="lbl">처치</span><span class="val" id="zr-kills">0</span></div>' +
          '</div>' +
        '</div>' +
        '<div class="zr-root">' +
          '<div class="zr-stage-wrap" id="zr-wrap">' +
            '<canvas class="zr-canvas" id="zr-canvas" width="960" height="540" role="img" aria-label="동구 좀비 로드 게임 화면"></canvas>' +
            '<div class="zr-banner" id="zr-banner" aria-live="polite"></div>' +
            '<div class="zr-wxbadge" id="zr-wx"><span id="zr-wx-i">☀️</span><b id="zr-wx-n">황폐한 낮</b></div>' +
            '<div class="zr-touch" id="zr-touch">' +
              '<button class="btn zr-tbtn zr-brake" type="button" data-act="brake" aria-label="브레이크 (←/A)"><span class="zr-tl">◀ BRAKE</span><span class="zr-tk">←/A</span></button>' +
              '<button class="btn zr-tbtn zr-boost" type="button" data-act="boost" aria-label="부스터 (Space)"><span class="zr-tl">⚡ BOOST</span><span class="zr-tk">Space</span></button>' +
              '<button class="btn zr-tbtn zr-shop" type="button" id="zr-shopbtn" aria-label="상점 열기 (G)"><span class="zr-tl">🏪 상점</span><span class="zr-tk">G</span></button>' +
              '<button class="btn zr-tbtn zr-fire" type="button" id="zr-firebtn" data-act="fire" aria-label="사격 (F)"><span class="zr-tl">🔫 FIRE</span><span class="zr-tk" id="zr-firek">F</span></button>' +
              '<button class="btn primary zr-tbtn zr-gas" type="button" data-act="gas" aria-label="가속 (→/D)"><span class="zr-tl">▶ GAS</span><span class="zr-tk">→/D</span></button>' +
            '</div>' +
            '<div class="zr-ov zr-start show" id="zr-start">' +
              '<div class="zr-ov-card">' +
                '<h3>🧟 동구 좀비 로드</h3>' +
                '<p class="zr-ovsub" id="zr-ovsub">스테이지 1 · 안전지대까지 <b>1,500m</b></p>' +
                '<div class="zr-ovcar" id="zr-ovcar">🏍️ 오토바이 · 빨강 · 무기 없음</div>' +
                '<p class="zr-ovtip">오른쪽 <b>차고·부품·장갑·무기</b>에서 업그레이드한 뒤 <b>▶ 출발!</b>을 누르세요.<br>PC: <span class="kbd">→</span> 가속 · <span class="kbd">←</span> 브레이크/공중자세 · <span class="kbd">Space</span> 부스터 점프 · <span class="kbd">F</span> 사격 · <span class="kbd">G</span> 상점·일시정지</p>' +
                '<button class="btn primary zr-bigbtn" id="zr-startgo" type="button">▶ 출발!</button>' +
              '</div>' +
            '</div>' +
            '<div class="zr-ov zr-result" id="zr-result">' +
              '<div class="zr-ov-card" id="zr-rcard">' +
                '<h3 id="zr-rtitle">결과</h3>' +
                '<p class="zr-ovsub" id="zr-rsub"></p>' +
                '<div class="zr-ovcar" id="zr-rday">DAY 1</div>' +
                '<div class="zr-rgrid">' +
                  '<div><span>도달 거리</span><b id="zr-rdist">0m</b></div>' +
                  '<div><span>처치 좀비</span><b id="zr-rkills">0</b></div>' +
                  '<div><span>획득 코인</span><b id="zr-rcoins">0</b></div>' +
                  '<div><span>보너스</span><b id="zr-rbonus">0</b></div>' +
                '</div>' +
                '<div class="new-record" id="zr-newrec" hidden>🏆 신기록!</div>' +
                '<div class="ov-actions">' +
                  '<button class="btn primary" id="zr-ragain" type="button">🔁 다시 도전</button>' +
                  '<button class="btn" id="zr-rnext" type="button" hidden>▶ 다음 스테이지</button>' +
                  '<button class="btn" id="zr-rgarage" type="button">🔧 창고에서 업그레이드</button>' +
                '</div>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="zr-panel" id="zr-panel">' +
            '<div class="zr-toprow">' +
              '<div class="zr-stages" id="zr-stages"></div>' +
              '<span class="zr-wallet" id="zr-wallet">🪙 0</span>' +
            '</div>' +
            '<div class="zr-shopbanner" id="zr-shopbanner"><b>🏪 상점 모드 (일시정지 중) — ▶ 계속 출발!</b><small>카드를 눌러 스펙·다음 레벨을 구경하고 업그레이드 · G를 다시 누르면 이어서 주행!</small></div>' +
            '<button class="btn primary zr-go" id="zr-go" type="button">▶ 출발!</button>' +
            '<button class="btn zr-restartbtn" id="zr-restart" type="button" hidden>🔄 처음부터 다시</button>' +
            '<div class="zr-tabs" id="zr-tabs">' +
              '<button type="button" class="zr-tab is-active" data-tab="garage">🚗 차고</button>' +
              '<button type="button" class="zr-tab" data-tab="parts">🔧 부품</button>' +
              '<button type="button" class="zr-tab" data-tab="armor">🛡️ 장갑</button>' +
              '<button type="button" class="zr-tab" data-tab="weapon">🔫 무기</button>' +
            '</div>' +
            '<div class="zr-tabbody" id="zr-tabbody"></div>' +
            '<p class="zr-hint" id="zr-hint">거리 보너스 + 처치 코인으로 <b>차고</b>에서 더 강한 차량으로 진화하세요!</p>' +
          '</div>' +
        '</div>' +
      '</div>';

    els.wrap = root.querySelector('#zr-wrap');
    els.canvas = root.querySelector('#zr-canvas');
    els.ctx = els.canvas.getContext('2d');
    els.banner = root.querySelector('#zr-banner');
    els.wx = root.querySelector('#zr-wx');
    els.wxi = root.querySelector('#zr-wx-i');
    els.wxn = root.querySelector('#zr-wx-n');
    els.rday = root.querySelector('#zr-rday');
    els.firebtn = root.querySelector('#zr-firebtn');
    els.firekey = root.querySelector('#zr-firek');
    els.touch = root.querySelector('#zr-touch');
    els.shopbtn = root.querySelector('#zr-shopbtn');
    els.restart = root.querySelector('#zr-restart');
    els.start = root.querySelector('#zr-start');
    els.result = root.querySelector('#zr-result');
    els.rcard = root.querySelector('#zr-rcard');
    els.rtitle = root.querySelector('#zr-rtitle');
    els.rsub = root.querySelector('#zr-rsub');
    els.rdist = root.querySelector('#zr-rdist');
    els.rkills = root.querySelector('#zr-rkills');
    els.rcoins = root.querySelector('#zr-rcoins');
    els.rbonus = root.querySelector('#zr-rbonus');
    els.newrec = root.querySelector('#zr-newrec');
    els.ragain = root.querySelector('#zr-ragain');
    els.rnext = root.querySelector('#zr-rnext');
    els.rgarage = root.querySelector('#zr-rgarage');
    els.startgo = root.querySelector('#zr-startgo');
    els.ovsub = root.querySelector('#zr-ovsub');
    els.ovcar = root.querySelector('#zr-ovcar');
    els.stages = root.querySelector('#zr-stages');
    els.wallet = root.querySelector('#zr-wallet');
    els.go = root.querySelector('#zr-go');
    els.tabs = root.querySelector('#zr-tabs');
    els.tabbody = root.querySelector('#zr-tabbody');
    els.hint = root.querySelector('#zr-hint');
    els.panel = root.querySelector('#zr-panel');
    els.shopbanner = root.querySelector('#zr-shopbanner');
    els.shopLabel = root.querySelector('#zr-shopbtn .zr-tl');
    els.dist = root.querySelector('#zr-dist');
    els.fuel = root.querySelector('#zr-fuel');
    els.hp = root.querySelector('#zr-hp');
    els.coins = root.querySelector('#zr-coins');
    els.kills = root.querySelector('#zr-kills');
  }

  /* ── 배너 ───────────────────────────────────────────────────────── */
  function showBanner(text, cls, dur) {
    if (!els.banner) return;
    els.banner.textContent = text;
    els.banner.className = 'zr-banner show' + (cls ? ' ' + cls : '');
    clearTimeout(S.bannerTimer);
    S.bannerTimer = setTimeout(function () {
      if (els.banner) els.banner.className = 'zr-banner';
    }, dur || 1600);
  }

  /* ── 패널 렌더 ──────────────────────────────────────────────────── */
  function stageBtnHtml(st) {
    var unlocked = st.n <= save.unlockedStage;
    var active = st.n === save.stage;
    var best = save.stats[st.n].best;
    var label = unlocked ? ('스테이지 ' + st.n + '<br>' + fmtNum(st.goalM) + 'm') : ('🔒 스테이지 ' + st.n);
    return '<button type="button" class="zr-stagebtn' + (active ? ' is-active' : '') + '" data-stage="' + st.n + '"' +
      (unlocked ? '' : ' disabled') + ' title="' + (unlocked ? ('최고 ' + fmtNum(best) + 'm') : '이전 스테이지를 클리어하면 열립니다') + '">' + label + '</button>';
  }

  function statBar(label, val, max, cls, text) {
    var pct = clamp(Math.round(val / max * 100), 0, 100);
    return '<div class="zr-stat"><span>' + label + '<b>' + text + '</b></span><div class="zr-bar ' + (cls || '') + '"><i style="width:' + pct + '%"></i></div></div>';
  }

  /* ── 상점 미리보기(쇼핑) 상세 카드 ─────────────────────────────── */
  function statsFor(over) {
    var weapons = save.weapons;
    var weapon = save.weapon;
    if (over && over.weaponId) {
      weapons = Object.assign({}, save.weapons);
      weapons[over.weaponId] = Object.assign({}, save.weapons[over.weaponId], { owned: true, lvl: over.weaponLvl || 1 });
      weapon = over.weaponId;
    }
    var sv = {
      car: (over && over.car) || save.car,
      parts: Object.assign({}, save.parts, (over && over.parts) || {}),
      armorParts: Object.assign({}, save.armorParts || { front: 0, side: 0, rear: 0 }, (over && over.armorParts) || {}),
      weapon: weapon,
      weapons: weapons
    };
    return getStats(sv);
  }
  function coinsNeed(cost) { return Math.max(0, Math.round(cost || 0) - save.coins); }
  function shortText(cost) { return '🪙 ' + fmtNum(coinsNeed(cost)) + ' 코인이 더 필요해요 (주행해서 모으기!)'; }
  function shortNoteHtml(cost) {
    if (coinsNeed(cost) <= 0) return '';
    return '<div class="zr-short">' + shortText(cost) + '</div>';
  }
  function dRow(label, cur, nxt) {
    var v = (nxt == null || nxt === cur) ? ('<b>' + cur + '</b>') : ('<b><em>' + cur + '</em> → <i>' + nxt + '</i></b>');
    return '<div class="zr-drow"><span>' + label + '</span>' + v + '</div>';
  }

  function carDetailHtml(id) {
    var v = VEHICLES[id];
    var owned = save.owned.indexOf(id) >= 0, sel = save.car === id;
    var fam = null, idx = -1;
    for (var f = 0; f < FAMILIES.length; f++) { var ii = FAMILIES[f].ids.indexOf(id); if (ii >= 0) { fam = FAMILIES[f]; idx = ii; break; } }
    var unlocked = idx <= 0 || (fam && save.owned.indexOf(fam.ids[idx - 1]) >= 0);
    var cur = getStats(), nxt = statsFor({ car: id });
    var rows = dRow('최고속도', Math.round(cur.maxSpeed / 10) + 'km/h', Math.round(nxt.maxSpeed / 10) + 'km/h') +
      dRow('등판 가속', Math.round(cur.accel), Math.round(nxt.accel)) +
      dRow('접지력', cur.grip.toFixed(2), nxt.grip.toFixed(2)) +
      dRow('내구도', cur.hpMax, nxt.hpMax) +
      dRow('연료량', Math.round(cur.fuelMax), Math.round(nxt.fuelMax)) +
      dRow('돌파력', Math.round(cur.hitPower), Math.round(nxt.hitPower));
    var foot;
    if (sel) foot = '<button type="button" class="zr-buy on" disabled>선택 중 ✓</button>';
    else if (owned) foot = '<button type="button" class="zr-buy" data-action="selcar" data-id="' + id + '">이 차량으로 장착 (무료)</button>';
    else if (!unlocked) foot = '<span class="zr-dnote">🔒 이전 차량을 먼저 해금하면 열려요</span>';
    else foot = '<button type="button" class="zr-buy" data-action="buycar" data-id="' + id + '">🪙 ' + fmtNum(v.cost) + ' 해금·장착</button>' + shortNoteHtml(v.cost);
    return '<div class="zr-detail" data-detail="car:' + id + '">' +
      '<div class="zr-dhead"><span>' + v.emoji + ' ' + v.name + ' 상세 스펙</span><small>' + (owned ? (sel ? '선택 중' : '보유') : (unlocked ? '🪙 ' + fmtNum(v.cost) : '🔒 잠김')) + '</small><button type="button" class="zr-dclose" data-action="closeView" aria-label="닫기">✕</button></div>' +
      '<p class="zr-ddesc">' + v.tag + ' · 지금 타는 차량 대비(현재 부품·장갑 적용)</p>' +
      '<div class="zr-drows">' + rows + '</div>' +
      '<div class="zr-dfoot">' + foot + '</div>' +
    '</div>';
  }

  function partDetailHtml(p) {
    var lvl = save.parts[p.id] || 0;
    var maxed = lvl >= PART_MAX;
    var cost = maxed ? 0 : PART_COSTS[lvl];
    var cur = getStats();
    var ov = {}; ov[p.id] = maxed ? lvl : lvl + 1;
    var nxt = maxed ? cur : statsFor({ parts: ov });
    var rows;
    if (p.id === 'engine') rows = dRow('최고속도', Math.round(cur.maxSpeed / 10) + 'km/h', Math.round(nxt.maxSpeed / 10) + 'km/h') + dRow('등판 가속', Math.round(cur.accel), Math.round(nxt.accel)) + dRow('돌파력', Math.round(cur.hitPower), Math.round(nxt.hitPower));
    else if (p.id === 'wheels') rows = dRow('접지력', cur.grip.toFixed(2), nxt.grip.toFixed(2)) + dRow('충격 피해 경감', Math.round((1 - cur.impactTaken) * 100) + '%', Math.round((1 - nxt.impactTaken) * 100) + '%') + dRow('서스펜션', cur.susp.toFixed(2), nxt.susp.toFixed(2));
    else if (p.id === 'boost') rows = dRow('니트로 용량', Math.round(cur.boostMax), Math.round(nxt.boostMax)) + dRow('점프 추진력', Math.round(cur.boostAccel), Math.round(nxt.boostAccel));
    else rows = dRow('내구도', cur.hpMax, nxt.hpMax) + dRow('연료량', Math.round(cur.fuelMax), Math.round(nxt.fuelMax)) + dRow('충돌 피해 경감', Math.round((1 - cur.dmgTaken) * 100) + '%', Math.round((1 - nxt.dmgTaken) * 100) + '%');
    var foot = maxed ? '<button type="button" class="zr-buy on" disabled>MAX 달성 ✓</button>' :
      '<button type="button" class="zr-buy" data-action="buyPart" data-id="' + p.id + '">Lv.' + (lvl + 1) + ' 강화 · 🪙 ' + fmtNum(cost) + '</button>' + shortNoteHtml(cost);
    return '<div class="zr-detail" data-detail="part:' + p.id + '">' +
      '<div class="zr-dhead"><span>' + p.icon + ' ' + p.name + ' Lv.' + lvl + ' 상세</span><small>' + (maxed ? 'MAX' : '다음 → Lv.' + (lvl + 1)) + '</small><button type="button" class="zr-dclose" data-action="closeView" aria-label="닫기">✕</button></div>' +
      '<p class="zr-ddesc">' + p.desc + '</p>' +
      '<div class="zr-drows">' + rows + '</div>' +
      '<div class="zr-dfoot">' + foot + '</div>' +
    '</div>';
  }

  function armorDetailHtml(p) {
    var ap = save.armorParts || { front: 0, side: 0, rear: 0 };
    var lvl = ap[p.id] || 0;
    var maxed = lvl >= PART_MAX;
    var cost = maxed ? 0 : ARMOR_COSTS[lvl];
    var cur = getStats();
    var ov = {}; ov[p.id] = maxed ? lvl : lvl + 1;
    var nxt = maxed ? cur : statsFor({ armorParts: ov });
    var curDur = cur.armorMax[p.id], nxtDur = nxt.armorMax[p.id];
    var rows = dRow('장갑 내구도', curDur ? curDur : '미장착', nxtDur) +
      dRow('충돌 피해', '-' + Math.round((1 - cur[p.id + 'Taken']) * 100) + '%', '-' + Math.round((1 - nxt[p.id + 'Taken']) * 100) + '%');
    if (p.id === 'front') rows += dRow('돌파력', Math.round(cur.hitPower), Math.round(nxt.hitPower));
    var foot = maxed ? '<button type="button" class="zr-buy on" disabled>MAX 달성 ✓</button>' :
      '<button type="button" class="zr-buy" data-action="buyArmor" data-id="' + p.id + '">Lv.' + (lvl + 1) + ' 장착 · 🪙 ' + fmtNum(cost) + '</button>' + shortNoteHtml(cost);
    return '<div class="zr-detail" data-detail="armor:' + p.id + '">' +
      '<div class="zr-dhead"><span>' + p.icon + ' ' + p.name + ' Lv.' + lvl + ' 상세</span><small>' + (maxed ? 'MAX' : '다음 → Lv.' + (lvl + 1)) + '</small><button type="button" class="zr-dclose" data-action="closeView" aria-label="닫기">✕</button></div>' +
      '<p class="zr-ddesc">' + p.desc + ' · 모든 차량 공용</p>' +
      '<div class="zr-drows">' + rows + '</div>' +
      '<div class="zr-dfoot">' + foot + '</div>' +
    '</div>';
  }

  function weaponDetailHtml(wid) {
    var w = WEAPONS[wid], ws = save.weapons[wid];
    var owned = ws.owned, eq = save.weapon === wid && owned;
    var lvl = owned ? ws.lvl : 0;
    var maxed = owned && lvl >= WEAPON_MAX;
    var curLvl = owned ? lvl : 1;
    var nxtLvl = owned ? Math.min(WEAPON_MAX, lvl + 1) : 1;
    function spec(l) {
      var dm = w.dmg * (1 + 0.5 * (l - 1)), rm = w.rate * (1 + 0.3 * (l - 1));
      return { dmg: w.kind === 'flame' ? (Math.round(dm) + '/s') : String(Math.round(dm)), rate: w.rate > 0 ? rm.toFixed(1) + '/s' : '지속', ammo: weaponAmmoMax(wid, l) + '발' };
    }
    var a = spec(curLvl), b = spec(nxtLvl);
    var rows;
    if (!owned) rows = dRow('Lv.1 피해', a.dmg) + dRow('Lv.1 연사', a.rate) + dRow('Lv.1 탄약', a.ammo);
    else if (!maxed) rows = dRow('피해', a.dmg, b.dmg) + dRow('연사', a.rate, b.rate) + dRow('탄약', a.ammo, b.ammo);
    else rows = dRow('피해 (MAX)', a.dmg) + dRow('연사', a.rate) + dRow('탄약', a.ammo);
    var foot = '';
    if (!owned) {
      foot = '<button type="button" class="zr-buy" data-action="buyWeapon" data-id="' + wid + '">🪙 ' + fmtNum(w.cost) + ' 해금·장착</button>' + shortNoteHtml(w.cost);
    } else {
      if (!eq) foot += '<button type="button" class="zr-buy" data-action="eqWeapon" data-id="' + wid + '">장착</button>';
      else foot += '<button type="button" class="zr-buy on" disabled>장착 중 ✓</button>';
      if (maxed) foot += '<button type="button" class="zr-buy on" disabled>MAX 강화 완료</button>';
      else {
        var uc = weaponUpgradeCost(wid, lvl + 1);
        foot += '<button type="button" class="zr-buy" data-action="upWeapon" data-id="' + wid + '">Lv.' + (lvl + 1) + ' 강화 · 🪙 ' + fmtNum(uc) + '</button>' + shortNoteHtml(uc);
      }
    }
    return '<div class="zr-detail" data-detail="weapon:' + wid + '">' +
      '<div class="zr-dhead"><span>' + w.icon + ' ' + w.name + (owned ? ' Lv.' + lvl : '') + ' 상세</span><small>' + (owned ? (eq ? '장착 중' : '보유') : '미보유 · Lv.1') + '</small><button type="button" class="zr-dclose" data-action="closeView" aria-label="닫기">✕</button></div>' +
      '<p class="zr-ddesc">' + w.desc + ' · ' + w.stat + '</p>' +
      '<div class="zr-drows">' + rows + '</div>' +
      '<div class="zr-dfoot">' + foot + '</div>' +
    '</div>';
  }

  function carRowHtml(carId, fam, idx) {
    var v = VEHICLES[carId];
    var owned = save.owned.indexOf(carId) >= 0;
    var sel = save.car === carId;
    var prev = idx > 0 ? fam.ids[idx - 1] : null;
    var prevOwned = !prev || save.owned.indexOf(prev) >= 0;
    var viewing = S.shopView && S.shopView.kind === 'car' && S.shopView.id === carId;
    var cls = 'zr-car' + (sel ? ' is-sel' : '') + (owned ? ' is-owned' : '') + (!owned ? ' is-locked' : '') + (!owned && prevOwned ? ' is-next' : '') + (viewing ? ' is-view' : '');
    var tag, action;
    if (sel) { tag = '선택 중'; action = 'viewCar'; }
    else if (owned) { tag = '보유'; action = 'selcar'; }
    else if (!prevOwned) { tag = '🔒 이전 차량 먼저'; action = 'viewCar'; }
    else { tag = '🪙 ' + fmtNum(v.cost); action = 'viewCar'; }
    return '<button type="button" class="' + cls + '" data-action="' + action + '" data-id="' + carId + '">' +
      '<span class="zr-ce">' + v.emoji + '</span>' +
      '<span class="zr-ci"><b>' + v.name + '</b><small>' + v.tag + '</small></span>' +
      '<span class="zr-ct">' + tag + '</span>' +
    '</button>' + (viewing ? carDetailHtml(carId) : '');
  }

  function renderGarageTab() {
    var st = getStats(), v = st.v;
    var html = '<div class="zr-sect">';
    FAMILIES.forEach(function (fam) {
      html += '<div class="zr-famhead"><span>' + fam.label + '</span><small>' + fam.sub + '</small></div><div class="zr-carlist">';
      fam.ids.forEach(function (id, i) { html += carRowHtml(id, fam, i); });
      html += '</div>';
    });
    html += '</div>';
    html += '<div class="zr-sect"><div class="zr-secttitle"><span>📊 ' + v.emoji + ' ' + v.name + ' 성능</span><small>' + v.tag + '</small></div>' +
      '<div class="zr-stats">' +
        statBar('최고속도', st.maxSpeed, 1500, 'b2', Math.round(st.maxSpeed / 10) + 'km/h') +
        statBar('등판 가속', st.accel, 1400, 'b1', Math.round(st.accel)) +
        statBar('접지력', st.grip, 1.9, 'b2', st.grip.toFixed(2)) +
        statBar('내구도', st.hpMax, 560, 'b4', st.hpMax) +
        statBar('연료량', st.fuelMax, 210, 'b3', Math.round(st.fuelMax)) +
        statBar('돌파력', st.hitPower, 240, 'b1', Math.round(st.hitPower)) +
      '</div></div>';
    html += '<div class="zr-sect"><div class="zr-secttitle"><span>🌤️ 시간대 · 날씨</span><small>' + (save.weather === 'auto' ? '자동 순환 (Day마다 낮→밤→눈→비)' : '고정 선택') + '</small></div><div class="zr-wxbtns">' +
      '<button type="button" class="zr-wxbtn' + (save.weather === 'auto' ? ' is-active' : '') + '" data-action="setWeather" data-id="auto">🔄 자동</button>';
    WEATHER_ORDER.forEach(function (wid) {
      var w = WEATHERS[wid];
      html += '<button type="button" class="zr-wxbtn' + (save.weather === wid ? ' is-active' : '') + '" data-action="setWeather" data-id="' + wid + '" title="' + w.name + '">' + w.icon + ' ' + w.short + '</button>';
    });
    html += '</div>' +
      '<button type="button" class="zr-toggle' + (save.bgm ? ' on' : '') + '" data-action="toggleBgm">🎵 배경음악(BGM): ' + (save.bgm ? 'ON' : 'OFF') + '</button></div>';
    html += '<div class="zr-sect"><div class="zr-secttitle"><span>🎨 차량 도색</span><small>' + PAINTS[save.paint].name + '</small></div><div class="zr-paints">';
    PAINT_ORDER.forEach(function (pid) {
      var p = PAINTS[pid], bg;
      if (pid === 'camo') bg = 'linear-gradient(135deg,#5d6d3b 0 28%,#2d381d 28% 46%,#93a761 46% 66%,#3a4624 66% 82%,#6f7a3f 82%)';
      else if (pid === 'metal') bg = 'linear-gradient(135deg,#f4f8ff 0%,#b7c2d1 42%,#7c8aa0 64%,#e8f0ff 100%)';
      else bg = 'linear-gradient(135deg,' + p.light + ' 0%,' + p.main + ' 48%,' + p.dark + ' 100%)';
      html += '<button type="button" class="zr-paint zr-paintrow' + (save.paint === pid ? ' is-active' : '') + '" data-action="paint" data-id="' + pid + '" style="background:' + bg + '" aria-label="' + p.name + ' 도색" title="' + p.name + '"><small>' + p.name + '</small></button>';
    });
    html += '</div></div>';
    html += '<button type="button" class="zr-reset" data-action="reset">' + (Date.now() - S.resetArmAt < 3500 ? '⚠ 한 번 더 누르면 전체 초기화!' : '🔄 새 게임 (진행 초기화)') + '</button>';
    return html;
  }

  function renderPartsTab() {
    var html = '<p class="zr-tabtip">👆 부품 카드를 누르면 상세 스펙과 다음 레벨 효과를 미리 볼 수 있어요 (코인 부족해도 OK!)</p>';
    html += '<div class="zr-sect"><div class="zr-secttitle"><span>🔧 부품 업그레이드</span><small>최대 5단계 · 모든 차량 공용</small></div>';
    PARTS.forEach(function (p) {
      var lvl = save.parts[p.id] || 0;
      var viewing = S.shopView && S.shopView.kind === 'part' && S.shopView.id === p.id;
      var pips = '';
      for (var i = 0; i < PART_MAX; i++) pips += '<i class="' + (i < lvl ? 'on' : '') + '"></i>';
      var cost = lvl < PART_MAX ? PART_COSTS[lvl] : 0;
      var btn = lvl >= PART_MAX ? '<button type="button" class="zr-buy on" disabled>MAX</button>' :
        '<button type="button" class="zr-buy" data-action="buyPart" data-id="' + p.id + '">🪙 ' + fmtNum(cost) + '<br>강화</button>';
      html += '<div class="zr-itemwrap"><div class="zr-part' + (viewing ? ' is-view' : '') + '"><span class="zr-pi">' + p.icon + '</span>' +
        '<button type="button" class="zr-pm zr-cardbtn" data-action="viewPart" data-id="' + p.id + '" title="상세 스펙 보기"><b>' + p.name + ' <span style="color:#ffe27a">Lv.' + lvl + '</span></b><small>' + p.desc + '</small><div class="zr-pips">' + pips + '</div></button>' +
        btn + '</div>' + (viewing ? partDetailHtml(p) : '') + '</div>';
    });
    html += '</div>';
    return html;
  }

  function renderArmorTab() {
    var html = '<p class="zr-tabtip">👆 장갑 카드를 누르면 부위별 상세 스펙과 다음 레벨 효과를 미리 볼 수 있어요!</p>';
    html += '<div class="zr-sect zr-armor-sect"><div class="zr-secttitle"><span>🛡️ 장갑 3부위 업그레이드</span><small>앞·옆·뒤 · 모든 차량 공용</small></div>';
    ARMOR_PARTS.forEach(function (p) {
      var lvl = (save.armorParts && save.armorParts[p.id]) || 0;
      var viewing = S.shopView && S.shopView.kind === 'armor' && S.shopView.id === p.id;
      var pips = '';
      for (var i = 0; i < PART_MAX; i++) pips += '<i class="' + (i < lvl ? 'on' : '') + '"></i>';
      var cost = lvl < PART_MAX ? ARMOR_COSTS[lvl] : 0;
      var btn = lvl >= PART_MAX ? '<button type="button" class="zr-buy on" disabled>MAX</button>' :
        '<button type="button" class="zr-buy" data-action="buyArmor" data-id="' + p.id + '">🪙 ' + fmtNum(cost) + '<br>장착</button>';
      html += '<div class="zr-itemwrap"><div class="zr-part' + (viewing ? ' is-view' : '') + '"><span class="zr-pi">' + p.icon + '</span>' +
        '<button type="button" class="zr-pm zr-cardbtn" data-action="viewArmor" data-id="' + p.id + '" title="상세 스펙 보기"><b>' + p.name + ' <span style="color:#ffe27a">Lv.' + lvl + '</span></b><small>' + p.desc + '</small><div class="zr-pips">' + pips + '</div></button>' +
        btn + '</div>' + (viewing ? armorDetailHtml(p) : '') + '</div>';
    });
    html += '</div>';
    html += '<p class="zr-hint">장갑은 부딪힌 방향(앞·옆·뒤)의 피해를 먼저 막아주고, 내구도가 다 닳으면 파손됩니다. 부품 탭의 <b>장갑/연료탱크</b>는 차체 내구도·연료량을 올려요!</p>';
    return html;
  }

  function renderWeaponTab() {
    var html = '<p class="zr-tabtip">👆 무기 카드를 누르면 피해·연사·탄약 스펙과 다음 레벨 효과를 비교해 볼 수 있어요!</p>';
    html += '<div class="zr-sect"><div class="zr-secttitle"><span>🔫 무기 장착 · 강화</span><small>한 번에 1종 장착</small></div>';
    html += '<button type="button" class="zr-toggle' + (save.autoFire ? ' on' : '') + '" data-action="toggleAuto">🎯 자동 사격: ' + (save.autoFire ? 'ON (가까운 좀비를 자동 조준)' : 'OFF (F / FIRE 버튼으로 수동 사격)') + '</button>';
    WEAPON_ORDER.forEach(function (wid) {
      var w = WEAPONS[wid], ws = save.weapons[wid];
      var eq = save.weapon === wid && ws.owned;
      var viewing = S.shopView && S.shopView.kind === 'weapon' && S.shopView.id === wid;
      var pips = '';
      for (var i = 0; i < WEAPON_MAX; i++) pips += '<i class="' + (ws.owned && i < ws.lvl ? 'on' : '') + '"></i>';
      var btns = '';
      if (!ws.owned) {
        btns += '<button type="button" class="zr-buy" data-action="buyWeapon" data-id="' + wid + '">🪙 ' + fmtNum(w.cost) + '<br>해금</button>';
      } else {
        if (eq) btns += '<button type="button" class="zr-buy on" disabled>장착 중 ✓</button>';
        else btns += '<button type="button" class="zr-buy" data-action="eqWeapon" data-id="' + wid + '">장착</button>';
        if (ws.lvl < WEAPON_MAX) {
          var uc = weaponUpgradeCost(wid, ws.lvl + 1);
          btns += '<button type="button" class="zr-buy" data-action="upWeapon" data-id="' + wid + '">Lv' + (ws.lvl + 1) + ' 🪙 ' + fmtNum(uc) + '</button>';
        }
      }
      html += '<div class="zr-itemwrap"><div class="zr-wpn' + (eq ? ' is-eq' : '') + (viewing ? ' is-view' : '') + '"><span class="zr-wi">' + w.icon + '</span>' +
        '<button type="button" class="zr-wm zr-cardbtn" data-action="viewWeapon" data-id="' + wid + '" title="상세 스펙 보기"><b>' + w.name + (ws.owned ? ' <span style="color:#ffe27a">Lv.' + ws.lvl + '</span>' : '') + '</b><small>' + w.desc + '<br>' + w.stat + '<br>🔫 탄약 ' + weaponAmmoMax(wid, ws.owned ? ws.lvl : 1) + (ws.owned && ws.lvl < WEAPON_MAX ? ' → Lv' + (ws.lvl + 1) + ' ' + weaponAmmoMax(wid, ws.lvl + 1) : ' (Lv1 기준 · 소진 후 직접 충돌 시 차체 손상)') + '</small><div class="zr-pips">' + pips + '</div></button>' +
        '<span class="zr-wbtns">' + btns + '</span></div>' + (viewing ? weaponDetailHtml(wid) : '') + '</div>';
    });
    html += '</div>';
    return html;
  }

  function renderPanel() {
    if (!els.stages) return;
    if (S.activeTab === 'tune') S.activeTab = 'parts';
    if (S.activeTab !== 'garage' && S.activeTab !== 'parts' && S.activeTab !== 'armor' && S.activeTab !== 'weapon') S.activeTab = 'garage';
    S.stats = getStats();
    els.stages.innerHTML = STAGES.map(stageBtnHtml).join('');
    els.wallet.textContent = '🪙 ' + fmtNum(save.coins);
    Array.prototype.forEach.call(els.tabs.querySelectorAll('.zr-tab'), function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-tab') === S.activeTab);
    });
    if (S.activeTab === 'garage') els.tabbody.innerHTML = renderGarageTab();
    else if (S.activeTab === 'parts') els.tabbody.innerHTML = renderPartsTab();
    else if (S.activeTab === 'armor') els.tabbody.innerHTML = renderArmorTab();
    else els.tabbody.innerHTML = renderWeaponTab();
    var driving = S.mode === 'running';
    var shopMode = driving && S.shopPaused;
    els.panel.classList.toggle('is-shopmode', shopMode);
    els.panel.classList.remove('is-running');
    els.go.textContent = driving ? (S.shopPaused ? '▶ 계속 출발!' : '🏪 상점 열기 · 일시정지') : '▶ 출발!';
    if (els.shopLabel) els.shopLabel.textContent = shopMode ? '▶ 계속 출발' : '🏪 상점';
    if (els.restart) els.restart.hidden = !driving;
    if (els.shopbanner) els.shopbanner.setAttribute('aria-hidden', shopMode ? 'false' : 'true');
    var hints = {
      garage: '차량 카드를 눌러 상세 스펙을 비교하세요 — 코인이 모자라도 구경·쇼핑 OK!',
      parts: '부품은 모든 차량 공용 · Lv마다 효과가 쌓여요. 코인이 모자라도 눌러서 구경 OK!',
      armor: '앞·옆·뒤 장갑은 부딪힌 방향 피해를 먼저 막아줘요. 코인이 모자라도 구경 OK!',
      weapon: '무기는 한 번에 1종 장착 · Lv마다 피해 +50%·연사 +30%! 코인이 모자라도 구경 OK!'
    };
    if (els.hint) els.hint.innerHTML = hints[S.activeTab] || hints.garage;
    renderStartInfo();
    updateWeatherBadge();
  }

  function updateWeatherBadge() {
    if (!els.wxi) return;
    var wx = WEATHERS[S.weatherId] || WEATHERS.day;
    els.wxi.textContent = wx.icon;
    els.wxn.textContent = wx.name;
    if (els.wx) els.wx.title = (save.weather === 'auto' ? '자동 순환' : '고정 선택') + ' · ' + wx.name;
  }

  function renderStartInfo() {
    if (!els.ovsub) return;
    var meta = STAGES[save.stage - 1];
    var nextDay = (save.day || 0) + 1;
    var wxp = WEATHERS[weatherForDay(nextDay, save.stage)] || WEATHERS.day;
    els.ovsub.innerHTML = '스테이지 ' + meta.n + ' · 안전지대까지 <b>' + fmtNum(meta.goalM) + 'm</b> · ' + wxp.icon + ' ' + wxp.name + ' · <b>DAY ' + nextDay + '</b>';
    var v = VEHICLES[save.car];
    var w = (save.weapon && save.weapons[save.weapon].owned) ? (' · ' + WEAPONS[save.weapon].icon + ' ' + WEAPONS[save.weapon].name + ' Lv.' + save.weapons[save.weapon].lvl + ' (' + weaponAmmoMax(save.weapon, save.weapons[save.weapon].lvl) + '발)') : ' · 무기 없음';
    var ap = save.armorParts || {};
    var arm = (ap.front || ap.side || ap.rear) ? (' · 🛡️앞' + (ap.front || 0) + '/옆' + (ap.side || 0) + '/뒤' + (ap.rear || 0)) : '';
    els.ovcar.textContent = v.emoji + ' ' + v.name + ' · ' + PAINTS[save.paint].name + w + arm;
  }

  function updateWallet() { if (els.wallet) els.wallet.textContent = '🪙 ' + fmtNum(save.coins); }

  /* ── HUD 갱신 ───────────────────────────────────────────────────── */
  function updateHud() {
    if (!els.dist) return;
    var st = S.stats || getStats();
    var run = S.run;
    var distM = 0, fuelPct = 100, hpPct = 100, coins = 0, kills = 0;
    if (run && S.car) {
      distM = Math.max(0, Math.floor((S.car.x - START_X) / PPM));
      if (ST && distM > ST.goalM) distM = ST.goalM;
      fuelPct = clamp(Math.round(S.car.fuel / st.fuelMax * 100), 0, 100);
      hpPct = clamp(Math.round(S.car.hp / st.hpMax * 100), 0, 100);
      coins = run.coins + (run.settled || 0); kills = run.kills;
    } else if (S.car) {
      fuelPct = 100; hpPct = 100;
    }
    els.dist.textContent = fmtNum(distM) + 'm';
    els.fuel.textContent = fuelPct + '%';
    els.fuel.style.color = fuelPct <= 25 ? 'dc2626' : '';
    els.hp.textContent = hpPct + '%';
    els.hp.style.color = hpPct <= 25 ? 'dc2626' : '';
    els.coins.textContent = fmtNum(coins);
    els.kills.textContent = fmtNum(kills);
    if (els.firekey) {
      var hasW = !!(S.stats && S.stats.weapon);
      var am = (hasW && S.car && S.car.ammo != null) ? Math.ceil(Math.max(0, S.car.ammo)) : null;
      els.firekey.textContent = am == null ? 'F' : ('F · ' + am);
      if (els.firebtn) els.firebtn.classList.toggle('is-empty', hasW && am != null && am <= 0);
    }
    updateWeatherBadge();
  }

  /* ── 차량 초기 배치 (창고 대기 장면) ────────────────────────────── */
  function makeCarObj(v, st) {
    var gy = groundAt(START_X);
    return {
      x: START_X, y: gy - (v.wheelR + v.axleY + v.restExt - 4), vx: 0, vy: 0, ang: 0, av: 0,
      wheelAng: [0, 0], comp: [3, 3], contact: [true, true], N: [0, 0],
      fuel: st.fuelMax, hp: st.hpMax, boost: 1, boosting: false, onGround: true,
      airTime: 0, stuckT: 0, moved: false, recoil: 0, muzzle: 0, hurtFlash: 0, dead: false,
      weaponCd: 0, vulcanSpin: 0, flameTick: 0, prevX: START_X, curLayer: 0, gL: [0, 0], wLayer: [0, 0], canDeck: false, launchT: 0,
      ammo: st.weapon ? st.weaponAmmo : 0, ammoMax: st.weapon ? st.weaponAmmo : 0, ammoWarned: false,
      armorLv: { front: st.armor.front, side: st.armor.side, rear: st.armor.rear },
      armorDur: { front: st.armorMax.front, side: st.armorMax.side, rear: st.armorMax.rear },
      armorMax: { front: st.armorMax.front, side: st.armorMax.side, rear: st.armorMax.rear },
      armorHit: { front: 0, side: 0, rear: 0 }, bodyHits: 0, wasBoost: false
    };
  }
  function cloneObstacles() {
    if (!ST || !ST.obstacles) return [];
    return ST.obstacles.map(function (o) {
      var k = OBST_KINDS[o.kind] || OBST_KINDS.crate;
      return { x: o.x, y: zGy(o.layer || 0, o.x), layer: o.layer || 0, kind: o.kind, w: k.w, h: k.h, hp: k.hp, maxHp: k.hp, broken: false, cd: 0, wob: 0 };
    });
  }

  function resetIdleCar() {
    ST = buildStageData(save.stage);
    S.stats = getStats();
    S.mode = 'garage';
    S.shopPaused = false;
    S.weatherId = weatherForDay((save.day || 0) + 1, save.stage);
    S.zombies = [];
    S.projectiles = [];
    S.particles = [];
    S.pickups = clonePickups();
    S.obstacles = cloneObstacles();
    S.bossRef = null; S.showBossBar = false;
    S.lightFlash = 0;
    S.car = makeCarObj(S.stats.v, S.stats);
    S.cam.x = S.car.x - W * 0.30;
    S.cam.y = S.car.y - H * 0.62;
    S.cam.shake = 0;
    S.run = null;
  }

  function clonePickups() {
    return ST.pickups.map(function (p) { return { x: p.x, y: p.y, kind: p.kind, val: p.val, taken: false, ph: p.ph, layer: p.layer || 0 }; });
  }
  function cloneZombies() {
    var rng = makeRng((ST.meta.seed * 7 + 13) >>> 0);
    var sc = 1 + 0.12 * (ST.idx - 1);
    return ST.zombieSpawns.map(function (sp, i) {
      var t = ZTYPES[sp.type];
      var hp = Math.round(t.hp * (t.boss ? (1 + 0.18 * (ST.idx - 1)) : sc));
      var ly = sp.layer || 0;
      return {
        id: i, type: sp.type, x: sp.x, y: zGy(ly, sp.x), layer: ly, hp: hp, maxHp: hp,
        alive: true, phase: rng() * TAU, facing: -1, state: 'idle', cling: false, offX: 0, offY: 0,
        vx: 0, hitCd: 0, stun: 0, burn: 0, hitFlash: 0, wob: rng() * TAU, wobSp: 0.8 + rng() * 0.9
      };
    });
  }

  /* ── 주행 시작 / 종료 ───────────────────────────────────────────── */
  function hideOverlays() {
    els.start.classList.remove('show');
    els.result.classList.remove('show');
  }

  function startRun() {
    if (!S.mounted) return;
    ST = buildStageData(save.stage);
    save.day = Math.max(0, Math.floor(Number(save.day) || 0)) + 1;
    S.stats = getStats();
    S.mode = 'running';
    S.shopPaused = false;
    S.time = 0;
    S.weatherId = weatherForDay(save.day, ST.idx);
    S.lightFlash = 0; S.lightT = 2 + Math.random() * 3;
    S.beatBest = false; S.ammoEmptyShown = false;
    S.zombies = cloneZombies();
    S.projectiles = [];
    S.particles = [];
    S.pickups = clonePickups();
    S.obstacles = cloneObstacles();
    S.bossRef = null; S.showBossBar = false;
    S.turretAng = 0; S.aimWorld = 0; S.fireFlash = 0; S.flameOn = false;
    S.car = makeCarObj(S.stats.v, S.stats);
    var prevSt = save.stats[escapeStage(ST.meta.n)];
    S.run = {
      coins: 0, settled: 0, kills: 0, minerals: 0, maxDist: 0, cleared: false, reason: '',
      startFuel: S.stats.fuelMax, time: 0, day: save.day, weather: S.weatherId,
      prevBestM: (prevSt && prevSt.best) || 0, beatBest: false, armorBreaks: 0, obstaclesBroken: 0
    };
    saveGame();
    S.cam.x = S.car.x - W * 0.30;
    S.cam.y = S.car.y - H * 0.62;
    S.cam.shake = 0;
    hideOverlays();
    keys.gas = keys.brake = keys.boost = keys.fire = false;
    touch.gas = touch.brake = touch.boost = touch.fire = false;
    clearDownButtons();
    S.activeTab = S.activeTab || 'garage';
    renderPanel();
    updateHud();
    var wx = curWeather();
    showBanner('DAY ' + save.day + ' · ' + wx.icon + ' ' + wx.name + ' — 출발!', 'good', 1700);
    SND.play('start');
    ZRAudio.startRun();
  }

  var REASONS = {
    fuel:   { title: '⛽ 연료 소진!', sub: '연료가 바닥나 여기서 멈췄습니다. <b>장갑/연료탱크</b>를 강화하거나 연료통을 챙기세요!', cls: 'bad', sfx: 'lose' },
    wreck:  { title: '💥 차량 파괴!', sub: '좀비에게 차량이 부서졌습니다. <b>장갑</b>과 <b>무기</b>를 강화하세요!', cls: 'bad', sfx: 'gameover' },
    water:  { title: '🌊 물에 빠짐!', sub: '계곡에 빠졌습니다. <b>부스터 점프</b>로 건너뛰세요!', cls: 'bad', sfx: 'splash' },
    stuck:  { title: '⛰️ 언덕을 못 넘음!', sub: '힘이 부족해 멈췄습니다. <b>엔진/변속기</b>와 <b>바퀴</b>를 강화하세요!', cls: 'bad', sfx: 'lose' },
    goal:   { title: '🏁 안전지대 도착!', sub: '', cls: 'clear', sfx: 'fanfare' }
  };

  function finishRun(reason) {
    if (S.mode !== 'running') return;
    var meta = ST.meta;
    var distM = clamp(Math.floor((S.car.x - START_X) / PPM), 0, meta.goalM);
    var clear = reason === 'goal';
    var distBonus = Math.floor(distM * 0.25);
    var clearBonus = clear ? meta.clearBonus : 0;
    var earnCoins = S.run.coins + (S.run.settled || 0);
    var total = earnCoins + distBonus + clearBonus;
    /* 상점에서 이미 정산된 코인(S.run.settled)은 지급됐으므로 남은 몫만 더한다 */
    var pending = S.run.coins + distBonus + clearBonus;
    S.run.reason = reason;
    S.run.cleared = clear;
    S.run.maxDist = distM;
    S.mode = 'ended';
    S.shopPaused = false;
    S.stats = getStats();
    ZRAudio.stopRun();

    /* 보상 지급 및 저장 */
    var prevBestM = S.run.prevBestM || 0;
    save.coins += pending;
    save.runs++;
    var prevSt = save.stats[escapeStage(meta.n)];
    var isRecord = distM > prevSt.best;
    if (isRecord) prevSt.best = distM;
    if (clear) prevSt.clears++;
    if (clear && meta.n < STAGES.length && save.unlockedStage < meta.n + 1) save.unlockedStage = meta.n + 1;
    recordBest(distM);
    saveGame();

    /* 오버레이 */
    var R = REASONS[reason] || REASONS.stuck;
    els.rcard.className = 'zr-ov-card' + (R.cls ? ' ' + R.cls : '');
    els.rtitle.textContent = clear ? ('🏁 스테이지 ' + meta.n + ' 클리어!') : R.title;
    els.rsub.innerHTML = clear
      ? ('안전지대 도착! ' + fmtNum(meta.goalM) + 'm 완주 성공 — 획득 코인 <b>+' + fmtNum(total) + '</b>' + (meta.n < STAGES.length ? ' · 스테이지 ' + (meta.n + 1) + ' 해금!' : ' · 최종 스테이지 완주!'))
      : R.sub;
    if (els.rday) {
      var wxf = WEATHERS[S.weatherId] || WEATHERS.day;
      var bestShown = prevSt.best;
      els.rday.textContent = '📅 DAY ' + (S.run.day || save.day) + ' · ' + wxf.icon + ' ' + wxf.name + ' · 🚩 최고 기록 ' + fmtNum(bestShown) + 'm' +
        (isRecord && distM > 0 ? ' (+' + fmtNum(distM - prevBestM) + 'm)' : '');
    }
    els.rdist.textContent = fmtNum(distM) + 'm';
    els.rkills.textContent = fmtNum(S.run.kills) + '마리';
    els.rcoins.textContent = '+' + fmtNum(earnCoins);
    els.rbonus.textContent = '+' + fmtNum(distBonus + clearBonus);
    els.newrec.hidden = !isRecord || distM <= 0;
    if (isRecord && distM > 0) els.newrec.textContent = '🏆 신기록! ' + fmtNum(distM) + 'm' + (prevBestM > 0 ? ' (어제보다 +' + fmtNum(distM - prevBestM) + 'm)' : '');
    els.rnext.hidden = !(clear && meta.n < STAGES.length);
    els.rnext.textContent = '▶ 스테이지 ' + (meta.n + 1) + ' 도전';
    els.result.classList.add('show');
    SND.play(clear ? 'fanfare' : (R.sfx || 'lose'));
    if (clear) {
      showBanner('🏁 STAGE ' + meta.n + ' CLEAR!', 'good', 2200);
      for (var i = 0; i < 5; i++) burstFireworks(S.car.x + 120 + i * 90, S.car.y - 140 - (i % 2) * 50);
      S.cam.shake = 8;
    } else {
      showBanner(R.title, 'bad', 1800);
    }
    renderPanel();
    updateHud();
  }
  function escapeStage(n) { return n; }

  function nextStage() {
    var cur = save.stage;
    if (cur < STAGES.length && save.unlockedStage >= cur + 1) {
      save.stage = cur + 1;
      saveGame();
      ST = buildStageData(save.stage);
      resetIdleCar();
      renderPanel();
      updateHud();
      startRun();
    }
  }

  function gotoGarage() {
    els.result.classList.remove('show');
    els.start.classList.add('show');
    resetIdleCar();
    S.shopView = null;
    S.activeTab = save.coins > 0 ? 'parts' : 'garage';
    renderPanel();
    updateHud();
    if (window.matchMedia && window.matchMedia('(max-width: 859px)').matches && els.panel && els.panel.scrollIntoView) {
      try { els.panel.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
    }
  }

  /* ── 상점(차고·부품·장갑·무기) 언제든 열기 ───────────────────────────── */
  function scrollPanelIntoView() {
    if (window.matchMedia && window.matchMedia('(max-width: 859px)').matches && els.panel && els.panel.scrollIntoView) {
      try { els.panel.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
    }
  }

  /* 주행 중 상점에 들어갈 때까지 모은 코인을 지금 장부에 정산한다 (중복 지급 방지용으로 S.run.settled에 기록) */
  function settleRunCoins() {
    if (S.mode === 'running' && S.run && S.run.coins > 0) {
      S.run.settled = (S.run.settled || 0) + S.run.coins;
      save.coins += S.run.coins;
      S.run.coins = 0;
      saveGame();
    }
  }

  function pauseDrivingForShop() {
    if (S.mode !== 'running' || S.shopPaused) return;
    S.shopPaused = true;
    settleRunCoins();
    keys.gas = keys.brake = keys.boost = keys.fire = false;
    touch.gas = touch.brake = touch.boost = touch.fire = false;
    clearDownButtons();
  }

  function openShop(tab) {
    if (!S.mounted) return;
    var changed = tab && tab !== S.activeTab;
    if (tab) S.activeTab = tab === 'tune' ? 'parts' : tab;
    if (S.mode === 'running') {
      pauseDrivingForShop();
      if (changed) S.shopView = null;
      SND.play('click');
      renderPanel(); updateHud();
      showBanner('🏪 상점 열림 — 일시정지 중! 강화 후 ▶ 계속 출발!', 'good', 1500);
      scrollPanelIntoView();
      return;
    }
    if (changed) S.shopView = null;
    SND.play('click');
    renderPanel();
    showBanner('🏪 상점', 'good', 700);
    scrollPanelIntoView();
  }

  /* G 키·🏪 상점 버튼 토글: 달리는 중이면 즉시 일시정지 + 상점 열기, 상점 중이면 이어서 출발 */
  function toggleShop(tab) {
    if (!S.mounted) return;
    if (S.mode === 'running') {
      if (S.shopPaused && !tab) { resumeRun(); return; }
      openShop(tab);
      return;
    }
    openShop(tab);
  }

  function resumeRun() {
    if (S.mode !== 'running' || !S.shopPaused) return;
    S.shopPaused = false;
    keys.gas = keys.brake = keys.boost = keys.fire = false;
    touch.gas = touch.brake = touch.boost = touch.fire = false;
    clearDownButtons();
    SND.play('start');
    renderPanel(); updateHud();
    showBanner('▶ 계속 출발!', 'good', 1000);
    if (window.matchMedia && window.matchMedia('(max-width: 859px)').matches && els.wrap && els.wrap.scrollIntoView) {
      try { els.wrap.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
    }
  }

  /* 주행 중 차량을 바꿀 때 새 차체 크기에 맞춰 현재 자리에 안전히 다시 앉힌다 */
  function reseatCarForLoadout() {
    if (!S.car || S.mode !== 'running') return;
    var st = getStats(); S.stats = st;
    var v = st.v, c = S.car;
    c.hp = Math.min(c.hp, st.hpMax);
    c.fuel = Math.min(c.fuel, st.fuelMax);
    var ly = c.curLayer || 0;
    var gy = layerY(ly, c.x);
    if (isNaN(gy)) { ly = 0; gy = groundAt(c.x); }
    c.curLayer = ly;
    c.y = gy - (v.wheelR + v.axleY + v.restExt - 4);
    c.vx = 0; c.vy = 0; c.ang = 0; c.av = 0;
    c.comp = [3, 3]; c.contact = [true, true];
    c.prevX = c.x; c.wLayer = [ly, ly]; c.gL = [ly, ly];
  }

  /* ── 구매/업그레이드 액션 ───────────────────────────────────────── */
  function doAction(action, id) {
    if (!action) return;
    /* 주행 중에도 상점 버튼은 항상 작동한다: 주행을 잠시 멈추고 모은 코인을 정산한 뒤 구매 */
    if (S.mode === 'running' && !S.shopPaused) pauseDrivingForShop();
    var st = getStats();
    /* 상점 구경(쇼핑): 카드를 누르면 상세 스펙·다음 레벨 효과를 열고 닫는다 (코인 유무 무관) */
    if (action === 'viewCar' || action === 'viewPart' || action === 'viewArmor' || action === 'viewWeapon') {
      var vk = action === 'viewCar' ? 'car' : action === 'viewPart' ? 'part' : action === 'viewArmor' ? 'armor' : 'weapon';
      if (S.shopView && S.shopView.kind === vk && S.shopView.id === id) S.shopView = null;
      else S.shopView = { kind: vk, id: id };
      SND.play('click');
      renderPanel();
      if (S.shopView) {
        try {
          var dEl = els.tabbody.querySelector('.zr-detail');
          if (dEl && dEl.scrollIntoView) dEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        } catch (err) {}
      }
      return;
    }
    if (action === 'closeView') {
      S.shopView = null; SND.play('click'); renderPanel(); return;
    }
    if (action === 'buycar') {
      var v = VEHICLES[id];
      if (!v || save.owned.indexOf(id) >= 0) return;
      var fam = null, idx = -1;
      for (var f = 0; f < FAMILIES.length; f++) { var ii = FAMILIES[f].ids.indexOf(id); if (ii >= 0) { fam = FAMILIES[f]; idx = ii; break; } }
      if (!fam) return;
      if (idx > 0 && save.owned.indexOf(fam.ids[idx - 1]) < 0) { S.shopView = { kind: 'car', id: id }; renderPanel(); showBanner('이전 차량을 먼저 해금하세요!', 'bad', 1300); return; }
      if (save.coins < v.cost) { S.shopView = { kind: 'car', id: id }; SND.play('wrong'); renderPanel(); showBanner(shortText(v.cost), 'bad', 2000); return; }
      save.coins -= v.cost;
      save.owned.push(id);
      save.car = id;
      S.shopView = { kind: 'car', id: id };
      saveGame();
      SND.play('upgrade');
      showBanner('🎉 ' + v.name + ' 해금!', 'good', 1500);
      if (S.mode === 'garage') resetIdleCar();
      else if (S.mode === 'running') reseatCarForLoadout();
      renderPanel(); updateHud();
      return;
    }
    if (action === 'selcar') {
      if (!VEHICLES[id] || save.owned.indexOf(id) < 0) return;
      save.car = id; S.shopView = { kind: 'car', id: id }; saveGame(); SND.play('select');
      if (S.mode === 'garage') resetIdleCar();
      else if (S.mode === 'running') reseatCarForLoadout();
      renderPanel(); updateHud();
      return;
    }
    if (action === 'buyPart') {
      var part = null;
      for (var pi = 0; pi < PARTS.length; pi++) if (PARTS[pi].id === id) part = PARTS[pi];
      if (!part) return;
      var lvl = save.parts[id] || 0;
      if (lvl >= PART_MAX) return;
      var cost = PART_COSTS[lvl];
      if (save.coins < cost) { S.shopView = { kind: 'part', id: id }; SND.play('wrong'); renderPanel(); showBanner(shortText(cost), 'bad', 2000); return; }
      save.coins -= cost;
      save.parts[id] = lvl + 1;
      S.shopView = { kind: 'part', id: id };
      saveGame();
      SND.play('upgrade');
      showBanner(part.icon + ' ' + part.name + ' Lv.' + (lvl + 1) + ' 강화!', 'good', 1400);
      if (S.mode === 'garage') resetIdleCar();
      renderPanel(); updateHud();
      return;
    }
    if (action === 'paint') {
      if (!PAINTS[id]) return;
      save.paint = id; saveGame(); SND.play('click');
      renderPanel();
      return;
    }
    if (action === 'buyArmor') {
      var apart = null;
      for (var ai = 0; ai < ARMOR_PARTS.length; ai++) if (ARMOR_PARTS[ai].id === id) apart = ARMOR_PARTS[ai];
      if (!apart) return;
      if (!save.armorParts) save.armorParts = { front: 0, side: 0, rear: 0 };
      var alvl = save.armorParts[id] || 0;
      if (alvl >= PART_MAX) return;
      var acost = ARMOR_COSTS[alvl];
      if (save.coins < acost) { S.shopView = { kind: 'armor', id: id }; SND.play('wrong'); renderPanel(); showBanner(shortText(acost), 'bad', 2000); return; }
      save.coins -= acost;
      save.armorParts[id] = alvl + 1;
      S.shopView = { kind: 'armor', id: id };
      saveGame();
      SND.play('upgrade');
      showBanner('🛡️ ' + apart.name + ' Lv.' + (alvl + 1) + ' 장착!', 'good', 1400);
      if (S.mode === 'garage') resetIdleCar();
      else if (S.car) {
        var nst = getStats(); S.stats = nst;
        S.car.armorLv[id] = nst.armor[id];
        S.car.armorMax[id] = nst.armorMax[id];
        S.car.armorDur[id] = nst.armorMax[id];
        if (S.mode === 'running') S.car.hp = Math.min(S.car.hp, nst.hpMax);
      }
      renderPanel(); updateHud();
      return;
    }
    if (action === 'setWeather') {
      if (id !== 'auto' && !WEATHERS[id]) return;
      save.weather = id; saveGame(); SND.play('click');
      if (S.mode === 'garage') { S.weatherId = weatherForDay((save.day || 0) + 1, save.stage); }
      renderPanel(); updateWeatherBadge();
      return;
    }
    if (action === 'toggleBgm') {
      save.bgm = !save.bgm; saveGame(); SND.play('click');
      showBanner('🎵 배경음악 ' + (save.bgm ? 'ON' : 'OFF'), 'good', 900);
      renderPanel();
      return;
    }
    if (action === 'toggleAuto') {
      save.autoFire = !save.autoFire; saveGame(); SND.play('click');
      renderPanel();
      return;
    }
    if (action === 'buyWeapon') {
      var w = WEAPONS[id]; if (!w) return;
      var ws = save.weapons[id];
      if (ws.owned) return;
      if (save.coins < w.cost) { S.shopView = { kind: 'weapon', id: id }; SND.play('wrong'); renderPanel(); showBanner(shortText(w.cost), 'bad', 2000); return; }
      save.coins -= w.cost;
      ws.owned = true; ws.lvl = 1;
      save.weapon = id;
      S.shopView = { kind: 'weapon', id: id };
      saveGame(); SND.play('upgrade');
      syncCarWeapon();
      showBanner('🔫 ' + w.name + ' 장착!', 'good', 1500);
      renderPanel(); updateHud();
      return;
    }
    if (action === 'eqWeapon') {
      if (!WEAPONS[id] || !save.weapons[id].owned) return;
      save.weapon = id; S.shopView = { kind: 'weapon', id: id }; saveGame(); SND.play('select');
      syncCarWeapon();
      renderPanel(); updateHud();
      return;
    }
    if (action === 'upWeapon') {
      var ww = WEAPONS[id]; if (!ww) return;
      var ww2 = save.weapons[id];
      if (!ww2.owned || ww2.lvl >= WEAPON_MAX) return;
      var uc = weaponUpgradeCost(id, ww2.lvl + 1);
      if (save.coins < uc) { S.shopView = { kind: 'weapon', id: id }; SND.play('wrong'); renderPanel(); showBanner(shortText(uc), 'bad', 2000); return; }
      save.coins -= uc;
      ww2.lvl++;
      S.shopView = { kind: 'weapon', id: id };
      saveGame(); SND.play('upgrade');
      syncCarWeapon();
      showBanner(ww.icon + ' ' + ww.name + ' Lv.' + ww2.lvl + ' 강화! (탄약 ' + weaponAmmoMax(id, ww2.lvl) + ')', 'good', 1400);
      renderPanel(); updateHud();
      return;
    }
    if (action === 'reset') {
      var now = Date.now();
      if (now - S.resetArmAt > 3500) {
        S.resetArmAt = now;
        renderPanel();
        SND.play('click');
        return;
      }
      S.resetArmAt = 0;
      save = defaultSave();
      try { Arcade.storage.set(BEST_KEY, 0); } catch (e) {}
      saveGame();
      SND.play('wrong');
      showBanner('새 게임으로 초기화했습니다', 'good', 1600);
      ST = buildStageData(1);
      S.shopPaused = false;
      S.shopView = null;
      resetIdleCar();
      renderPanel(); updateHud();
      return;
    }
  }

  function syncCarWeapon() {
    var nst = getStats();
    S.stats = nst;
    if (!S.car) return;
    S.car.ammo = nst.weaponAmmo;
    S.car.ammoMax = nst.weaponAmmo;
    S.car.ammoWarned = false;
    S.car.weaponCd = 0;
    if (S.mode === 'running') S.ammoEmptyShown = false;
  }

  function clearDownButtons() {
    if (!els.touch) return;
    Array.prototype.forEach.call(els.touch.querySelectorAll('.zr-tbtn'), function (b) { b.classList.remove('is-down'); });
  }

  /* ── 파티클 · 텍스트 ────────────────────────────────────────────── */
  function addParticle(p) {
    if (S.particles.length > 760) S.particles.splice(0, 80);
    S.particles.push(p);
  }
  function addText(x, y, text, color, size) {
    addParticle({ type: 'text', x: x, y: y, vx: (Math.random() - 0.5) * 26, vy: -74, life: 0.95, maxLife: 0.95, text: text, color: color || '#ffe27a', size: size || 15, grav: 0, drag: 1.4 });
  }
  function spawnSmoke(x, y, vx, vy, size, life, color) {
    addParticle({ type: 'smoke', x: x, y: y, vx: vx, vy: vy, life: life, maxLife: life, size: size, grav: -30, drag: 1.1, color: color || 'rgba(150,150,170,' });
  }
  function spawnDust(x, y, vx) {
    addParticle({ type: 'dust', x: x + (Math.random() - 0.5) * 20, y: y - 4, vx: -vx * 0.12 + (Math.random() - 0.5) * 50, vy: -20 - Math.random() * 40, life: 0.45, maxLife: 0.45, size: 5 + Math.random() * 7, grav: -10, drag: 2 });
  }
  function spawnTireSmoke(c) {
    var v = S.stats.v, rx = (Math.random() - 0.5) * v.wb;
    addParticle({ type: 'smoke', x: c.x + rx, y: c.y + v.wheelR + 6, vx: -c.vx * 0.2 + (Math.random() - 0.5) * 30, vy: -30 - Math.random() * 30, life: 0.5, maxLife: 0.5, size: 8 + Math.random() * 8, grav: -30, drag: 1.3, color: 'rgba(190,190,205,' });
  }
  function spawnBoostFlame(c) {
    var v = S.stats.v;
    var cosA = Math.cos(c.ang), sinA = Math.sin(c.ang);
    var ex = -v.len * 0.5 + 2, ey = v.axleY - 2;
    var wx = c.x + ex * cosA - ey * sinA, wy = c.y + ex * sinA + ey * cosA;
    var back = c.ang + Math.PI;
    for (var i = 0; i < 2; i++) {
      var a = back + (Math.random() - 0.5) * 0.35;
      var sp = 160 + Math.random() * 180;
      addParticle({ type: 'flame', x: wx + (Math.random() - 0.5) * 8, y: wy + (Math.random() - 0.5) * 8, vx: Math.cos(a) * sp + c.vx * 0.55, vy: Math.sin(a) * sp + c.vy * 0.4 + 20, life: 0.26 + Math.random() * 0.14, maxLife: 0.4, size: 7 + Math.random() * 7, grav: -60, drag: 2.0 });
    }
    if (Math.random() < 0.35) spawnSmoke(wx, wy, Math.cos(back) * 60 + c.vx * 0.3, Math.sin(back) * 40, 8 + Math.random() * 6, 0.5, 'rgba(90,90,110,');
  }
  function spawnFlameParticle(nx, ny, ang, spread) {
    var a = ang + (Math.random() - 0.5) * spread * 2;
    var sp = 440 + Math.random() * 300;
    addParticle({ type: 'flame', x: nx + (Math.random() - 0.5) * 6, y: ny + (Math.random() - 0.5) * 6, vx: Math.cos(a) * sp + S.car.vx * 0.45, vy: Math.sin(a) * sp - 30, life: 0.34 + Math.random() * 0.22, maxLife: 0.56, size: 8 + Math.random() * 9, grav: -180, drag: 2.2 });
  }
  function spawnMuzzleSmoke(mx, my, ang, n) {
    for (var i = 0; i < n; i++) {
      var a = ang + (Math.random() - 0.5) * 0.5;
      spawnSmoke(mx, my, Math.cos(a) * (60 + Math.random() * 120), Math.sin(a) * (60 + Math.random() * 90) - 30, 7 + Math.random() * 8, 0.5 + Math.random() * 0.3, 'rgba(170,170,185,');
    }
  }
  function spawnCasing(mx, my) {
    addParticle({ type: 'casing', x: mx, y: my, vx: -80 - Math.random() * 70 + S.car.vx * 0.5, vy: -180 - Math.random() * 90, life: 0.8, maxLife: 0.8, size: 5, grav: 1300, drag: 0.4, rot: Math.random() * TAU, vrot: 14 });
  }
  function spawnBlood(x, y, dir) {
    var g = Math.random() < 0.7;
    addParticle({ type: 'blood', x: x, y: y, vx: dir * (60 + Math.random() * 220) + (Math.random() - 0.5) * 80, vy: -120 - Math.random() * 220, life: 0.5 + Math.random() * 0.35, maxLife: 0.85, size: 3 + Math.random() * 4.5, grav: 1300, drag: 0.5, color: g ? '#6ea83a' : '#b3263a' });
  }
  function spawnSpark(x, y, n, color) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * TAU, sp = 80 + Math.random() * 320;
      addParticle({ type: 'spark', x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, life: 0.18 + Math.random() * 0.25, maxLife: 0.43, size: 1.6 + Math.random() * 2, grav: 900, drag: 0.8, color: color || '#ffe27a' });
    }
  }
  function spawnSplash(x, y) {
    for (var i = 0; i < 3; i++) {
      addParticle({ type: 'dust', x: x + (Math.random() - 0.5) * 40, y: y, vx: (Math.random() - 0.5) * 160, vy: -180 - Math.random() * 220, life: 0.6, maxLife: 0.6, size: 4 + Math.random() * 5, grav: 900, drag: 0.3, color: 'rgba(150,225,255,' });
    }
  }
  function burstFireworks(x, y) {
    var cols = ['#ffd23d', '#ff5c7a', '#8dffb8', '#8de6ff', '#ffa64d', '#d0a0ff'];
    var col = cols[Math.floor(Math.random() * cols.length)];
    for (var i = 0; i < 22; i++) {
      var a = (i / 22) * TAU + Math.random() * 0.2, sp = 140 + Math.random() * 180;
      addParticle({ type: 'firework', x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.9 + Math.random() * 0.5, maxLife: 1.3, size: 2.6 + Math.random() * 2, grav: 240, drag: 1.6, color: col });
    }
    addParticle({ type: 'ring', x: x, y: y, vx: 0, vy: 0, life: 0.4, maxLife: 0.4, r0: 100, color: col, size: 3, grav: 0, drag: 0 });
  }
  function explode(x, y, dmg, aoe, layer) {
    if (layer == null) layer = (S.car && S.car.curLayer) || 0;
    S.cam.shake = Math.max(S.cam.shake, 9);
    SND.play('explosion');
    addParticle({ type: 'ring', x: x, y: y, vx: 0, vy: 0, life: 0.34, maxLife: 0.34, r0: aoe * 1.05, color: '#ffd27a', size: 4, grav: 0, drag: 0 });
    for (var i = 0; i < 14; i++) {
      var a = Math.random() * TAU, sp = 90 + Math.random() * 330;
      addParticle({ type: 'flame', x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, life: 0.3 + Math.random() * 0.25, maxLife: 0.55, size: 12 + Math.random() * 12, grav: -120, drag: 2.2 });
    }
    for (var j = 0; j < 8; j++) {
      spawnSmoke(x + (Math.random() - 0.5) * 40, y + (Math.random() - 0.5) * 30, (Math.random() - 0.5) * 90, -40 - Math.random() * 70, 14 + Math.random() * 14, 0.8 + Math.random() * 0.5, 'rgba(64,60,70,');
    }
    spawnSpark(x, y, 12, '#ffcf6a');
    for (var k = 0; k < S.zombies.length; k++) {
      var z = S.zombies[k];
      if (!z.alive) continue;
      if ((z.layer || 0) !== layer) continue;
      var t = ZTYPES[z.type];
      var zx = z.cling ? z.clingX : z.x, zy = (z.cling ? z.clingY : z.y) - t.h * 0.5;
      var d = Math.hypot(zx - x, zy - y);
      if (d < aoe + t.r) {
        var f = 1 - 0.55 * clamp(d / aoe, 0, 1);
        damageZombie(z, dmg * f, 'explosion');
        if (z.alive) { z.stun = Math.max(z.stun, 0.5); }
      }
    }
    /* 폭발에 장애물도 부서진다 */
    for (var oi = 0; oi < S.obstacles.length; oi++) {
      var o = S.obstacles[oi];
      if (o.broken || (o.layer || 0) !== layer) continue;
      if (Math.hypot(o.x - x, (o.y - o.h * 0.5) - y) < aoe + o.w * 0.4) damageObstacle(o, dmg * 0.9);
    }
  }

  /* ── 좀비 피격/처치 ─────────────────────────────────────────────── */
  function damageZombie(z, dmg, cause) {
    if (!z.alive || dmg <= 0) return;
    var t = ZTYPES[z.type];
    if (t.armored && cause === 'bullet') dmg *= 0.72;
    z.hp -= dmg;
    z.hitFlash = 0.12;
    if (z.hp <= 0) killZombie(z, cause);
  }
  function killZombie(z, cause) {
    if (!z.alive) return;
    z.alive = false; z.cling = false;
    var t = ZTYPES[z.type];
    if (S.run) {
      S.run.kills++;
      S.run.coins += t.reward;
      addText(z.x, z.y - t.h - 12, '+' + t.reward, '#ffd23d', t.boss ? 22 : 15);
    }
    for (var i = 0; i < (t.boss ? 26 : (t.id === 'brute' ? 14 : 7)); i++) spawnBlood(z.x, z.y - t.h * 0.55, z.facing * -1);
    if (t.gem) {
      S.pickups.push({ x: z.x + (Math.random() - 0.5) * 30, y: z.y - t.h * 0.6, kind: 'gem', val: t.boss ? 100 : 30, taken: false, ph: Math.random() * TAU, drop: true, vy: -260 - Math.random() * 80 });
    }
    if (t.boss) {
      S.cam.shake = Math.max(S.cam.shake, 12);
      showBanner('☠ 알파 좀비 처치! +' + t.reward + ' 코인', 'good', 1700);
      SND.play('boom');
    } else {
      SND.play('pickup');
    }
  }

  /* ── 차량 물리 ──────────────────────────────────────────────────── */
  function weaponMount(v) {
    var bt = (v.axleY + 5) - v.bodyH;
    switch (v.shape) {
      case 'moto': return { x: 22, y: -36, barrel: 16 };
      case 'sedan': return { x: -6, y: bt - 4, barrel: 22 };
      case 'suv': return { x: -8, y: bt - 7, barrel: 22 };
      case 'muscle': return { x: 0, y: bt - 2, barrel: 24 };
      case 'super': return { x: -6, y: bt - 2, barrel: 24 };
      case 'pickup': return { x: -14, y: bt - 3, barrel: 22 };
      case 'truck': return { x: -14, y: bt - 5, barrel: 24 };
      case 'bigtruck': return { x: -26, y: bt - 5, barrel: 24 };
      case 'jeep': return { x: -10, y: bt - 3, barrel: 22 };
      case 'apc': return { x: -4, y: bt - 5, barrel: 24 };
      case 'tank': return { x: -8, y: bt - 24, barrel: 24 };
    }
    return { x: 0, y: bt - 4, barrel: 20 };
  }

  /* ── 차량·장갑 피해 및 파편 ─────────────────────────────────────── */
  function carLocalToWorld(c, lx, ly) {
    var cosA = Math.cos(c.ang), sinA = Math.sin(c.ang);
    return { x: c.x + lx * cosA - ly * sinA, y: c.y + lx * sinA + ly * cosA };
  }
  function armorUp(c, side) { return !!(c && c.armorDur && c.armorDur[side] > 0); }
  function spawnDebris(x, y, kind, n, backVx) {
    for (var i = 0; i < n; i++) {
      var col, w, h;
      if (kind === 'metal') { col = ['#c9d3e2', '#8e9bb0', '#6c778c', '#eef3fb'][i % 4]; w = 6 + Math.random() * 9; h = 3 + Math.random() * 5; }
      else if (kind === 'wood') { col = ['#b9834a', '#8a5c2e', '#d6a467'][i % 3]; w = 5 + Math.random() * 10; h = 3 + Math.random() * 4; }
      else if (kind === 'drum') { col = ['#c9453d', '#8f1c24', '#e0e4ee'][i % 3]; w = 5 + Math.random() * 7; h = 4 + Math.random() * 6; }
      else { col = ['#c9d3e2', '#3a4152', '#ffd27a'][i % 3]; w = 3 + Math.random() * 5; h = 2 + Math.random() * 3; }
      var dir = backVx == null ? -1 : (backVx >= 0 ? 1 : -1);
      addParticle({
        type: 'debris', shape: kind, x: x + (Math.random() - 0.5) * 14, y: y + (Math.random() - 0.5) * 14,
        vx: dir * (140 + Math.random() * 420) + (Math.random() - 0.5) * 140,
        vy: -130 - Math.random() * 320,
        rot: Math.random() * TAU, vrot: (Math.random() - 0.5) * 22,
        w: w, h: h, color: col, grav: 1450, drag: 0.25,
        life: 1.1 + Math.random() * 1.1, maxLife: 2.2, bounce: 0
      });
    }
  }
  function spawnArmorChunks(side, n) {
    var c = S.car, st = S.stats, v = st.v;
    if (!c) return;
    var lx = side === 'front' ? v.len * 0.48 : side === 'rear' ? -v.len * 0.48 : (Math.random() - 0.5) * v.len * 0.5;
    var ly = v.axleY + 5 - v.bodyH * 0.32;
    var wp = carLocalToWorld(c, lx, ly);
    spawnDebris(wp.x, wp.y, 'metal', n, -Math.sign(c.vx || 1));
    spawnSpark(wp.x, wp.y, 8, '#ffd98a');
    for (var i = 0; i < 4; i++) spawnSmoke(wp.x + (Math.random() - 0.5) * 20, wp.y + (Math.random() - 0.5) * 14, -60 - Math.random() * 120 + c.vx * 0.25, -40 - Math.random() * 60, 7 + Math.random() * 6, 0.55, 'rgba(120,120,135,');
  }
  function breakArmor(side) {
    var c = S.car;
    if (!c || !c.armorDur) return;
    c.armorDur[side] = 0;
    var name = side === 'front' ? '앞쪽 장갑' : side === 'side' ? '옆 장갑' : '뒤쪽 장갑';
    spawnArmorChunks(side, 14);
    S.cam.shake = Math.max(S.cam.shake, 8.5);
    ZRAudio.play('armorBreak');
    SND.play('crash');
    addText(c.x, c.y - 64, '🛡️ ' + name + ' 파손!', '#ff8a9b', 15);
    showBanner('🛡️💥 ' + name + ' 파손! 이제 몸으로 버텨야 해요!', 'bad', 1500);
    if (S.run) S.run.armorBreaks = (S.run.armorBreaks || 0) + 1;
  }
  /* 어떤 방향의 피해든 이 함수로: 장갑이 있으면 피해 경감 + 장갑 내구도 소모, 다 닳으면 파손 */
  function hurtCar(raw, side, sx, sy) {
    var c = S.car, st = S.stats;
    if (!c || raw <= 0 || S.mode !== 'running') return 0;
    var mult = side === 'front' ? st.frontTaken : (side === 'side' ? st.sideTaken : st.rearTaken);
    if (!armorUp(c, side)) mult = 1;
    var dmg = raw * mult;
    c.hp -= dmg;
    c.hurtFlash = Math.min(1, (c.hurtFlash || 0) + Math.min(0.5, 0.12 + dmg * 0.035));
    if (Math.random() < 0.35) spawnSpark(sx != null ? sx : c.x, sy != null ? sy : c.y - 20, 2, '#ffb85c');
    if (armorUp(c, side)) {
      var ad = raw * 1.2 + 0.35;
      c.armorDur[side] = Math.max(0, c.armorDur[side] - ad);
      c.armorHit[side] = 1;
      if (Math.random() < 0.5) {
        var v = st.v;
        var lx = side === 'front' ? v.len * 0.48 : side === 'rear' ? -v.len * 0.48 : 0;
        var wp = carLocalToWorld(c, lx, v.axleY + 2 - v.bodyH * 0.34);
        spawnDebris(wp.x, wp.y, 'metal', 2, -Math.sign(c.vx || 1));
      }
      if (c.armorDur[side] <= 0) breakArmor(side);
    } else {
      c.bodyHits = (c.bodyHits || 0) + 1;
      if (Math.random() < 0.3) {
        var sv = st.v;
        spawnDebris(c.x + (side === 'front' ? sv.len * 0.3 : -sv.len * 0.3), c.y - sv.bodyH * 0.4, 'scrap', 2, -Math.sign(c.vx || 1));
      }
    }
    if (c.hp <= 0) { c.hp = 0; finishRun('wreck'); }
    return dmg;
  }

  function handleLanding(impact) {
    if (impact < 1020) return;
    var st = S.stats, c = S.car;
    var dmg = (impact - 1020) * 0.045 * st.impactTaken;
    if (dmg >= 1) {
      var lgy = zGy(c.curLayer || 0, c.x);
      hurtCar(dmg, 'rear', c.x, lgy);
      if (S.mode !== 'running') return;
      S.cam.shake = Math.max(S.cam.shake, Math.min(12, 3 + dmg * 0.35));
      SND.play('crash');
      for (var i = 0; i < 8; i++) spawnDust(c.x + (Math.random() - 0.5) * 50, lgy, c.vx * 0.3);
      addText(c.x, c.y - 44, '-' + Math.round(dmg) + ' 충격', '#ff8a9b', 12);
    }
  }

  function updateCar(dt, drivable) {
    var c = S.car, st = S.stats, v = st.v;
    var prevX = c.x;
    var gas = drivable && inputOn('gas');
    var brake = drivable && inputOn('brake');
    var wantBoost = drivable && inputOn('boost') && c.boost > 0.006;
    c.boosting = !!wantBoost;
    if (wantBoost) {
      c.boost = Math.max(0, c.boost - dt * 0.30);
      S.cam.shake = Math.max(S.cam.shake, 1.2);
    } else if (drivable) {
      c.boost = Math.min(1, c.boost + dt * 0.05);
    }
    var SUB = 4, h = dt / SUB;
    var I = Math.max(700, v.wb * v.wb * 0.17);
    var impactVy = 0;
    var anyC = false;
    var lastN = 0;
    for (var s = 0; s < SUB; s++) {
      var cosA = Math.cos(c.ang), sinA = Math.sin(c.ang);
      var ax = 0, ay = GRAV, angAcc = 0;
      var speedF = c.vx * cosA + c.vy * sinA;
      var drive = 0;
      if (drivable) {
        if (gas) drive += st.accel * clamp(1.25 - speedF / st.maxSpeed, -0.25, 1);
        if (brake && speedF <= 30) drive -= st.accel * 0.5;
      }
      if (c.boosting) drive += st.boostAccel * clamp(1.25 - speedF / (st.maxSpeed * 1.32), 0, 1);
      var grounded = false, Ntot = 0;
      anyC = false;
      var preVy = c.vy;
      for (var i = 0; i < 2; i++) {
        var axl = i === 0 ? -v.wb / 2 : v.wb / 2;
        var ayl = v.axleY + v.restExt;
        var rx = axl * cosA - ayl * sinA;
        var ry = axl * sinA + ayl * cosA;
        var wx = c.x + rx, wy = c.y + ry;
        var gd = wheelGround(wx, wy, v.wheelR, c.wLayer[i], !!c.canDeck);
        var gy = gd.y;
        var slope = gd.slope;
        c.gL[i] = gd.layer;
        c.wLayer[i] = gd.layer;
        var pen = (wy + v.wheelR) - gy;
        if (pen > 0) {
          grounded = true; anyC = true;
          var pc = Math.min(pen, 46);
          var inv = 1 / Math.sqrt(1 + slope * slope);
          var nx = slope * inv, ny = -inv;
          var tx = inv, ty = slope * inv;
          var vpx = c.vx - c.av * ry, vpy = c.vy + c.av * rx;
          var vn = vpx * nx + vpy * ny;
          var vt = vpx * tx + vpy * ty;
          var k = 250 * st.susp, damp = 21 * Math.sqrt(st.susp);
          var N = k * pc - damp * vn;
          if (N < 0) N = 0; if (N > 12000) N = 12000;
          c.N[i] = N; c.comp[i] = clamp(pen, 0, 20); c.contact[i] = true;
          Ntot += N; lastN = N;
          var fx = N * nx, fy = N * ny;
          ax += fx; ay += fy;
          angAcc += (rx * fy - ry * fx) / I;
          if (!c._w) c._w = [{}, {}];
          var wd = c._w[i];
          wd.on = true; wd.tx = tx; wd.ty = ty; wd.vt = vt; wd.N = N; wd.rx = rx; wd.ry = ry;
        } else {
          c.N[i] = 0; c.comp[i] = Math.max(0, c.comp[i] - 70 * h); c.contact[i] = false;
          if (c._w && c._w[i]) c._w[i].on = false;
        }
      }
      if (grounded && Ntot > 0) {
        for (var j = 0; j < 2; j++) {
          var w = c._w[j]; if (!w || !w.on) continue;
          var share = w.N / Ntot;
          var Ft = drive * share;
          if (brake && w.vt > 30) Ft -= sign(w.vt) * Math.min(Math.abs(w.vt) * 3.6, st.accel * 1.2) * share;
          if (!drivable && w.vt > 25) Ft -= sign(w.vt) * Math.min(Math.abs(w.vt) * 3.6, st.accel * 1.1) * share;
          Ft -= w.vt * 0.22 * share;
          var maxT = st.grip * w.N + 1;
          var Ftc = clamp(Ft, -maxT, maxT);
          var fx2 = Ftc * w.tx, fy2 = Ftc * w.ty;
          ax += fx2; ay += fy2;
          angAcc += (w.rx * fy2 - w.ry * fx2) / I;
          if (Math.abs(Ft) > maxT) c.slip = Math.max(c.slip || 0, Math.min(1, (Math.abs(Ft) - maxT) / maxT));
          c.wheelAng[j] += (w.vt / v.wheelR) * h;
        }
      } else {
        c.wheelAng[0] += (c.vx / v.wheelR) * h * 0.5;
        c.wheelAng[1] += (c.vx / v.wheelR) * h * 0.5;
        var ctrl = (gas ? 1 : 0) - (brake ? 1 : 0);
        if (drivable) {
          var tgtA = clamp(Math.atan2(c.vy, Math.max(140, Math.abs(c.vx))) * 0.4, -0.5, 0.5);
          var dA = angNorm(tgtA - c.ang);
          c.av += clamp(dA * 9, -8, 8) * h;
          if (ctrl !== 0) c.av += ctrl * 3.8 * h;
        }
      }
      if (c.boosting) ay -= 580;
      if (grounded) {
        if (c.airTime > 0.13) c.av *= 0.42;
        c.av *= (1 - 2.4 * h);
        /* 착지 후 심하게 기울거나 뒤집힌 자세는 빠르게 바로 세운다 */
        var anC = angNorm(c.ang);
        if (Math.abs(anC) > 0.85) {
          c.av += clamp(-anC * 16, -14, 14) * 4.0 * h;
          c.av *= (1 - 1.4 * h);
        }
        if (Math.cos(c.ang) < -0.2) { var upA = Math.round(c.ang / TAU) * TAU; c.av += (upA - c.ang) * 14 * h; c.av *= (1 - 1.6 * h); }
      } else c.av *= (1 - 0.5 * h);
      var sp2 = c.vx * c.vx + c.vy * c.vy;
      if (sp2 > 100) {
        var dragF = 0.00000005 * sp2 * h;
        c.vx -= c.vx * dragF; c.vy -= c.vy * dragF * 0.62;
      }
      c.vx += ax * h; c.vy += ay * h; c.av += angAcc * h;
      c.vx = clamp(c.vx, -3000, 3000); c.vy = clamp(c.vy, -2800, 2800); c.av = clamp(c.av, -12, 12);
      c.x += c.vx * h; c.y += c.vy * h; c.ang += c.av * h;
      if (anyC) {
        if (c.airTime > 0.13 && preVy > impactVy) impactVy = preVy;
        c.airTime = 0;
      } else {
        c.airTime += h;
      }
    }
    if (v.shape === 'tank') c.trackOff = (c.trackOff || 0) + (c.vx / (v.wheelR || 27)) * dt;
    c.onGround = c.contact[0] || c.contact[1];
    if (c.contact[1] && !isNaN(c.gL[1])) c.curLayer = c.wLayer[1];
    else if (c.contact[0] && !isNaN(c.gL[0])) c.curLayer = c.wLayer[0];
    if (c.launchT > 0) c.launchT = Math.max(0, c.launchT - dt);
    else if ((c.curLayer | 0) !== 2 && c.onGround) c.canDeck = false;
    /* 고가도로 진입 런치패드: 부스트를 켜고 점프대를 넘으면 위층(고가)으로 발사 */
    if (drivable && ST && ST.blocks) {
      for (var bi2 = 0; bi2 < ST.blocks.length; bi2++) {
        var blk = ST.blocks[bi2];
        if (blk.kind === 'overpass' && prevX < blk.lipX && c.x >= blk.lipX && c.y < blk.lipY + 48 && c.vx > 200 && c.boosting && (c.curLayer || 0) === 0) {
          c.vy = Math.min(c.vy, -640);
          c.canDeck = true;
          c.launchT = 0.4;
          SND.play('boost');
          ZRAudio.play('boost');
          addText(c.x, c.y - 54, '⚡ 부스트 점프!', '#8de6ff', 14);
          for (var bf = 0; bf < 8; bf++) spawnBoostFlame(c);
        }
      }
    }
    c.slip = Math.max(0, (c.slip || 0) - dt * 4);
    if (impactVy > 0) { handleLanding(impactVy); if (S.mode !== 'running' && S.mode !== 'ended') return; }

    if (drivable) {
      var drain = (0.78 + (gas ? 1.55 : 0) + (c.boosting ? 2.1 : 0)) * st.burn;
      c.fuel -= drain * dt;
      if (c.fuel <= 0) { c.fuel = 0; finishRun('fuel'); return; }
    }
    var cl = c.curLayer || 0;
    var g = cl === 0 ? waterAt(c.x) : null;
    var drownG = (g && c.y > g.waterY - 2 && c.x > g.x0 && c.x < g.x1) ? g : null;
    if (!drownG && cl === 0) {
      for (var wi = 0; wi < 2 && !drownG; wi++) {
        var axw = wi === 0 ? -v.wb / 2 : v.wb / 2, ayw = v.axleY + v.restExt;
        var wcx = c.x + axw * Math.cos(c.ang) - ayw * Math.sin(c.ang);
        var wcy = c.y + axw * Math.sin(c.ang) + ayw * Math.cos(c.ang) + v.wheelR;
        for (var gi2 = 0; gi2 < ST.gaps.length; gi2++) {
          var gg2 = ST.gaps[gi2];
          if (wcx > gg2.x0 && wcx < gg2.x1 + 13 && wcy > gg2.farY + 32) { drownG = gg2; break; }
        }
      }
    }
    if (drownG) {
      for (var sp = 0; sp < 16; sp++) spawnSplash(c.x + (Math.random() - 0.5) * 60, drownG.waterY);
      S.cam.shake = 6;
      finishRun('water'); return;
    }
    if (c.y > 900) { finishRun('water'); return; }
    if (c.hp <= 0) { c.hp = 0; finishRun('wreck'); return; }
    if (drivable && c.x >= ST.goalX) { finishRun('goal'); return; }

    var spd = Math.hypot(c.vx, c.vy);
    if (drivable) {
      if (spd > 140) c.moved = true;
      if (c.airTime <= 0.03 && Math.abs(c.vx) < 30 && Math.abs(c.vy) < 70 && (c.moved || gas || brake || c.boosting)) c.stuckT += dt; else c.stuckT = Math.max(0, c.stuckT - dt * 2);
      if (c.stuckT > 2.6) { finishRun('stuck'); return; }
      if (c.x > S.run.maxDist) S.run.maxDist = c.x;
      if (c.hurtFlash > 0) c.hurtFlash = Math.max(0, c.hurtFlash - dt * 1.6);
      for (var kside in c.armorHit) { if (c.armorHit[kside] > 0) c.armorHit[kside] = Math.max(0, c.armorHit[kside] - dt * 4); }
      if (c.boosting) { for (var b = 0; b < 2; b++) spawnBoostFlame(c); }
      if (c.boosting && !c.wasBoost) { SND.play('boost'); ZRAudio.play('boost'); }
      c.wasBoost = c.boosting;
      if (spd > 420 && c.airTime < 0.05 && Math.random() < dt * 20) {
        var dxw = c.x - Math.cos(c.ang) * v.wb * 0.5;
        spawnDust(dxw, zGy(cl, dxw), c.vx);
      }
      if (c.slip > 0.3 && c.airTime < 0.05) spawnTireSmoke(c);
      /* 최고 기록 깃발 돌파 */
      if (!S.run.beatBest && S.run.prevBestM > 5 && cl === 0 && c.x >= START_X + S.run.prevBestM * PPM) {
        S.run.beatBest = true; S.beatBest = true;
        showBanner('🚩 최고 기록 ' + fmtNum(S.run.prevBestM) + 'm 돌파!', 'good', 1500);
        SND.play('combo'); ZRAudio.play('record');
        burstFireworks(c.x + 60, c.y - 120);
      }
      /* 비·눈 노면 효과 */
      var wxc = curWeather();
      if (c.onGround && spd > 280 && (wxc.wet || wxc.snowFx) && Math.random() < dt * 26) {
        var dww = c.x - Math.cos(c.ang) * v.wb * 0.5;
        var gwy = zGy(cl, dww);
        if (wxc.wet) spawnSplash(dww, gwy);
        else addParticle({ type: 'dust', x: dww, y: gwy - 3, vx: -c.vx * 0.15 + (Math.random() - 0.5) * 60, vy: -40 - Math.random() * 60, life: 0.4, maxLife: 0.4, size: 3 + Math.random() * 4, grav: 120, drag: 1.2, color: 'rgba(240,248,255,' });
      }
    }
  }

  /* ── 좀비 업데이트 ──────────────────────────────────────────────── */
  function updateZombies(dt) {
    var c = S.car, st = S.stats, meta = ST.meta;
    var left = S.cam.x - 280, right = S.cam.x + W + 560;
    var cl = c.curLayer || 0;
    for (var i = 0; i < S.zombies.length; i++) {
      var z = S.zombies[i];
      if (!z.alive) continue;
      if (z.x < left || z.x > right) { if (z.cling) { /* keep updating cling */ } else continue; }
      var t = ZTYPES[z.type];
      var zl = z.layer || 0;
      if (z.hitFlash > 0) z.hitFlash = Math.max(0, z.hitFlash - dt);
      if (z.hitCd > 0) z.hitCd = Math.max(0, z.hitCd - dt);
      if (z.stun > 0) z.stun = Math.max(0, z.stun - dt);
      if (z.burn > 0) {
        z.burn -= dt;
        damageZombie(z, 34 * dt, 'burn');
        if (!z.alive) continue;
        if (Math.random() < dt * 20) addParticle({ type: 'flame', x: z.x + (Math.random() - 0.5) * t.r, y: z.y - Math.random() * t.h, vx: (Math.random() - 0.5) * 30, vy: -90 - Math.random() * 60, life: 0.3, maxLife: 0.3, size: 6 + Math.random() * 5, grav: -160, drag: 1.4 });
      }
      var gz = zGy(zl, z.x);
      if (z.cling) {
        var cosA = Math.cos(c.ang), sinA = Math.sin(c.ang);
        z.clingX = c.x + z.offX * cosA - z.offY * sinA;
        z.clingY = c.y + z.offX * sinA + z.offY * cosA;
        /* 매달린 좀비: 옆 장갑·측면 피해 */
        hurtCar(t.dps * dt, 'side', z.clingX, z.clingY);
        if (S.mode !== 'running') return;
        c.hurtFlash = Math.min(1, (c.hurtFlash || 0) + dt * 1.2);
        if (Math.random() < dt * 2.4) SND.play('bite');
        if (Math.random() < dt * 7) addParticle({ type: 'spark', x: z.clingX, y: z.clingY, vx: (Math.random() - 0.5) * 120, vy: -40 - Math.random() * 90, life: 0.2, maxLife: 0.2, size: 2, grav: 600, drag: 1, color: '#ff8a9b' });
        if (Math.abs(c.vx) > t.shake && c.x > START_X) {
          z.cling = false; z.stun = 1.0; z.hitCd = 0.45;
          damageZombie(z, 14, 'shake');
          addText(c.x, c.y - 50, '흔들어 떼어냄!', '#ffe27a', 12);
        }
        if (c.hp <= 0) { c.hp = 0; finishRun('wreck'); return; }
        continue;
      }
      z.y = gz;
      var dx = c.x - z.x;
      var adx = Math.abs(dx);
      if (adx < 660) {
        z.facing = dx >= 0 ? 1 : -1;
        if (z.stun <= 0) {
          var sp = t.speed * (t.boss ? 1 : meta.speedMul);
          var nx = z.x + z.facing * sp * dt;
          var wn = zl === 0 ? waterAt(nx) : null;
          if (!wn || zGy(zl, nx) - gz < 90) z.x = nx;
          z.vx = z.facing * sp;
          z.state = 'chase';
        } else { z.vx = 0; z.state = 'stun'; }
        var halfLen = v_halfLen();
        var cTop = c.y - st.v.bodyH * 0.9, cBot = c.y + st.v.wheelR + 18;
        if (zl === cl && Math.abs(z.x - c.x) < halfLen * 0.8 + t.r && gz > cTop && (gz - t.h) < cBot) {
          var relSpeed = Math.abs(c.vx - z.vx);
          if (z.hitCd <= 0 && z.stun <= 0 && relSpeed >= t.crush * 0.85) {
            var cdmg = st.hitPower * clamp(relSpeed / 520, 0.4, 2.3) * t.crushMul;
            z.hitCd = 0.22;
            damageZombie(z, cdmg, 'crush');
            z.stun = Math.max(z.stun, t.boss ? 0.12 : 0.4);
            z.x -= z.facing * 16;
            c.vx *= t.boss ? 0.82 : (t.id === 'brute' ? 0.88 : 0.975);
            S.cam.shake = Math.max(S.cam.shake, t.boss ? 9 : (t.id === 'brute' ? 6.5 : 3));
            SND.play((t.id === 'walker' || t.id === 'runner') ? 'hit' : 'crash');
            ZRAudio.play('scream', t.id);
            for (var bp = 0; bp < 6; bp++) spawnBlood(z.x, gz - t.h * 0.6, z.facing * -1);
            /* 직접 충돌: 차 내구도 + 부딪힌 방향 장갑 내구도 소모 (무기로 쏴 죽인 경우는 여기 오지 않음 = 피해 0) */
            var side = z.x >= c.x ? 'front' : 'rear';
            var rawHit = t.crushDmg * clamp(relSpeed / 480, 0.45, 1.8);
            hurtCar(rawHit, side, z.x, gz - t.h * 0.6);
            if (S.mode !== 'running') return;
            if (relSpeed > 400) addText(z.x, gz - t.h - 16, '-' + Math.max(1, Math.round(rawHit)), '#ff8a9b', 12);
          } else if (z.stun <= 0 && !z.cling && Math.abs(z.x - c.x) < halfLen * 0.62 + t.r) {
            z.cling = true;
            z.offX = (c.x >= z.x ? -1 : 1) * st.v.len * 0.2;
            z.offY = -st.v.bodyH * 0.12;
            z.hitCd = 0.4;
            SND.play('bite');
            ZRAudio.play('scream', t.id);
          }
        }
      } else {
        z.state = 'idle'; z.vx = 0; z.phase += dt * 1.3;
      }
    }
  }
  function v_halfLen() { return S.stats.v.len * 0.5; }

  /* ── 무기 발사 ──────────────────────────────────────────────────── */
  function angNorm(a) { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; }
  function rotateTowards(cur, target, step) {
    var d = angNorm(target - cur);
    if (Math.abs(d) <= step) return target;
    return cur + sign(d) * step;
  }

  function updateWeapons(dt) {
    var c = S.car, st = S.stats, w = st.weapon;
    if (c.weaponCd > 0) c.weaponCd -= dt;
    if (c.muzzle > 0) c.muzzle = Math.max(0, c.muzzle - dt * 9);
    if (c.recoil > 0) c.recoil = Math.max(0, c.recoil - dt * 6);
    S.fireFlash = Math.max(0, S.fireFlash - dt * 5);
    S.flameOn = false;
    if (!w) return;
    if (c.ammo == null) c.ammo = st.weaponAmmo;
    var cl = c.curLayer || 0;
    var v = st.v, mount = weaponMount(v);
    var cosA = Math.cos(c.ang), sinA = Math.sin(c.ang);
    var px = c.x + mount.x * cosA - mount.y * sinA;
    var py = c.y + mount.x * sinA + mount.y * cosA;
    var range = w.range;
    var best = null, bestD = 1e9;
    for (var i = 0; i < S.zombies.length; i++) {
      var z = S.zombies[i];
      if (!z.alive) continue;
      if ((z.layer || 0) !== cl) continue;
      if (z.cling) {
        var zd = Math.hypot(z.clingX - px, z.clingY - py);
        if (zd < range + 40 && zd < bestD) { bestD = zd; best = z; }
        continue;
      }
      if (z.x < c.x - 70 || z.x > c.x + range + 50) continue;
      var t = ZTYPES[z.type];
      var zy = z.y - t.h * 0.62;
      var d = Math.hypot(z.x - px, zy - py);
      if (d < range + 34 && d < bestD) { bestD = d; best = z; }
    }
    if (best) {
      var bt = ZTYPES[best.type];
      var tx = best.cling ? best.clingX : best.x;
      var ty = best.cling ? best.clingY : (best.y - bt.h * 0.62);
      var aim = Math.atan2(ty - py, tx - px);
      var rel = clamp(angNorm(aim - c.ang), -1.2, 1.05);
      S.turretAng = rotateTowards(S.turretAng, rel, 9 * dt);
    } else {
      S.turretAng = rotateTowards(S.turretAng, -0.07, 6 * dt);
    }
    S.aimWorld = c.ang + S.turretAng;
    var manual = inputOn('fire');
    var trigger = (save.autoFire && best) || manual;
    if (!trigger) return;
    /* 탄약이 다 닳으면 사격 불가 — 이제 직접 부딪히면 차가 깎인다 */
    if (c.ammo <= 0.001) {
      c.ammo = 0;
      if (!c.ammoWarned) {
        c.ammoWarned = true;
        showBanner('🔫 탄약 소진! 이제 직접 돌파하면 차가 깎여요!', 'bad', 1600);
        SND.play('wrong');
      }
      return;
    }
    S.fireFlash = 1;
    if (w.kind === 'flame') {
      if (bestD > range + 26) return;
      S.flameOn = true;
      c.ammo = Math.max(0, c.ammo - dt * (w.drain || 12));
      var dirx = Math.cos(S.aimWorld), diry = Math.sin(S.aimWorld);
      var nozX = px + dirx * (mount.barrel + 4), nozY = py + diry * (mount.barrel + 4);
      for (var k = 0; k < S.zombies.length; k++) {
        var zz = S.zombies[k];
        if (!zz.alive) continue;
        if ((zz.layer || 0) !== cl) continue;
        var zt = ZTYPES[zz.type];
        var zx = zz.cling ? zz.clingX : zz.x, zy2 = (zz.cling ? zz.clingY : zz.y - zt.h * 0.5);
        var ddx = zx - nozX, ddy = zy2 - nozY;
        var dd = Math.hypot(ddx, ddy);
        if (dd > 8 && dd < range + zt.r) {
          var da = angNorm(Math.atan2(ddy, ddx) - S.aimWorld);
          if (Math.abs(da) < w.spread + 0.06) {
            damageZombie(zz, w.dmg * st.weaponDmgMul * dt, 'flame');
            if (zz.alive) zz.burn = Math.max(zz.burn, 0.85);
          }
        }
      }
      c.flameAcc = (c.flameAcc || 0) + dt * 66;
      while (c.flameAcc >= 1) { c.flameAcc -= 1; spawnFlameParticle(nozX, nozY, S.aimWorld, w.spread); }
      if (Math.random() < dt * 10) SND.play('whoosh');
      return;
    }
    if (c.weaponCd > 0) return;
    var rate = w.rate * st.weaponRateMul;
    c.weaponCd = 1 / rate;
    c.ammo = Math.max(0, c.ammo - 1);
    var dmg = w.dmg * st.weaponDmgMul;
    var dirA = S.aimWorld + (Math.random() - 0.5) * w.spread * 2;
    var mx = px + Math.cos(S.aimWorld) * mount.barrel, my = py + Math.sin(S.aimWorld) * mount.barrel;
    if (w.kind === 'bullet') {
      S.projectiles.push({ kind: 'bullet', layer: cl, x: mx, y: my, vx: Math.cos(dirA) * w.projSpeed + c.vx * 0.35, vy: Math.sin(dirA) * w.projSpeed, life: w.range / w.projSpeed + 0.08, dmg: dmg });
      c.muzzle = Math.max(c.muzzle, 1); c.recoil = Math.min(1, c.recoil + (w.spin ? 0.1 : 0.3));
      SND.play('gun');
      if (w.spin) { if (Math.random() < 0.7) spawnCasing(mx, my); c.vulcanSpin = (c.vulcanSpin || 0) + 0.6; }
    } else if (w.kind === 'shell') {
      S.projectiles.push({ kind: 'shell', layer: cl, x: mx, y: my, vx: Math.cos(dirA) * w.projSpeed + c.vx * 0.5, vy: Math.sin(dirA) * w.projSpeed, life: 1.7, dmg: dmg, aoe: w.aoe, grav: 420 });
      c.muzzle = 1.6; c.recoil = 1; c.vx -= Math.cos(dirA) * 95; c.vy -= Math.sin(dirA) * 40;
      S.cam.shake = Math.max(S.cam.shake, 5.5);
      SND.play('cannon');
      spawnMuzzleSmoke(mx, my, dirA, 9);
      spawnSpark(mx, my, 6, '#ffcf6a');
    } else if (w.kind === 'missile') {
      S.projectiles.push({ kind: 'missile', layer: cl, x: mx, y: my, vx: Math.cos(dirA) * w.projSpeed + c.vx * 0.5, vy: Math.sin(dirA) * w.projSpeed - 140, life: 3.2, dmg: dmg, aoe: w.aoe, target: best ? S.zombies.indexOf(best) : -1, speed: 700, trailT: 0 });
      c.muzzle = 1.2; c.recoil = 0.7; c.vx -= Math.cos(dirA) * 40; c.vy -= 20;
      S.cam.shake = Math.max(S.cam.shake, 3);
      SND.play('missile');
      spawnMuzzleSmoke(mx, my, dirA, 5);
    }
  }

  function updateProjectiles(dt) {
    var ps = S.projectiles;
    for (var i = ps.length - 1; i >= 0; i--) {
      var p = ps[i];
      var pl = p.layer || 0;
      p.life -= dt;
      var dead = false;
      if (p.kind === 'bullet') {
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.life <= 0) dead = true;
        if (!dead) {
          for (var z1 = 0; z1 < S.zombies.length; z1++) {
            var z = S.zombies[z1]; if (!z.alive) continue;
            if ((z.layer || 0) !== pl) continue;
            var t = ZTYPES[z.type];
            var zx = z.cling ? z.clingX : z.x, zy = z.cling ? z.clingY : z.y;
            if (p.x > zx - t.r && p.x < zx + t.r && p.y > zy - t.h * 1.12 && p.y < zy + 8) {
              damageZombie(z, p.dmg, 'bullet');
              for (var sp = 0; sp < 3; sp++) spawnBlood(p.x, p.y, sign(p.vx));
              spawnSpark(p.x, p.y, 2, '#ffd98a');
              dead = true; break;
            }
          }
        }
        if (!dead) {
          for (var o1 = 0; o1 < S.obstacles.length; o1++) {
            var ob = S.obstacles[o1];
            if (ob.broken || (ob.layer || 0) !== pl) continue;
            if (p.x > ob.x - ob.w * 0.5 && p.x < ob.x + ob.w * 0.5 && p.y > ob.y - ob.h && p.y < ob.y + 4) {
              damageObstacle(ob, p.dmg);
              spawnSpark(p.x, p.y, 3, '#ffd98a');
              dead = true; break;
            }
          }
        }
        if (!dead) {
          var gyB = layerY(pl, p.x);
          if (!isNaN(gyB) && p.y > gyB) { spawnSpark(p.x, p.y, 3, '#c9c2a8'); dead = true; }
        }
      } else if (p.kind === 'shell') {
        p.vy += p.grav * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (Math.random() < dt * 40) spawnSmoke(p.x, p.y, -p.vx * 0.06, -p.vy * 0.06, 4 + Math.random() * 3, 0.35, 'rgba(150,150,165,');
        if (p.life <= 0) dead = true;
        if (!dead) {
          for (var z2 = 0; z2 < S.zombies.length; z2++) {
            var zz = S.zombies[z2]; if (!zz.alive) continue;
            if ((zz.layer || 0) !== pl) continue;
            var tt = ZTYPES[zz.type];
            var zx2 = zz.cling ? zz.clingX : zz.x, zy2 = (zz.cling ? zz.clingY : zz.y) - tt.h * 0.55;
            if (Math.abs(p.x - zx2) < tt.r + 12 && Math.abs(p.y - zy2) < tt.h * 0.6 + 12) { explode(p.x, p.y, p.dmg, p.aoe, pl); dead = true; break; }
          }
        }
        if (!dead) {
          for (var o2 = 0; o2 < S.obstacles.length; o2++) {
            var ob2 = S.obstacles[o2];
            if (ob2.broken || (ob2.layer || 0) !== pl) continue;
            if (Math.abs(p.x - ob2.x) < ob2.w * 0.5 + 8 && p.y > ob2.y - ob2.h - 6 && p.y < ob2.y + 8) { explode(p.x, Math.min(p.y, ob2.y), p.dmg, p.aoe, pl); dead = true; break; }
          }
        }
        if (!dead) {
          var gyS = layerY(pl, p.x);
          var wgS = pl === 0 ? waterAt(p.x) : null;
          if ((!isNaN(gyS) && p.y > gyS) || (wgS && p.y > wgS.waterY)) { explode(p.x, Math.min(p.y, !isNaN(gyS) ? gyS : p.y), p.dmg, p.aoe, pl); dead = true; }
        }
      } else if (p.kind === 'missile') {
        var tgt = null;
        if (p.target >= 0) { var tz = S.zombies[p.target]; if (tz && tz.alive && (tz.layer || 0) === pl) tgt = tz; }
        var tx = tgt ? (tgt.cling ? tgt.clingX : tgt.x) : p.x + Math.cos(p.ang || 0) * 100;
        var ty = tgt ? ((tgt.cling ? tgt.clingY : tgt.y) - ZTYPES[tgt.type].h * 0.55) : p.y;
        if (tgt) {
          var want = Math.atan2(ty - p.y, tx - p.x);
          var cur = Math.atan2(p.vy, p.vx);
          var turn = 5.5 * dt;
          var diff = angNorm(want - cur);
          var na = cur + clamp(diff, -turn, turn);
          p.speed = Math.min(1250, p.speed + 1100 * dt);
          p.vx = Math.cos(na) * p.speed; p.vy = Math.sin(na) * p.speed;
        } else {
          p.vy += 120 * dt;
          p.vx += sign(p.vx || 1) * 320 * dt;
        }
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.trailT -= dt;
        if (p.trailT <= 0) {
          p.trailT = 0.022;
          spawnSmoke(p.x - p.vx * 0.02, p.y - p.vy * 0.02, -p.vx * 0.08 + (Math.random() - 0.5) * 30, -p.vy * 0.08 - 20, 5 + Math.random() * 4, 0.5 + Math.random() * 0.25, 'rgba(200,200,215,');
          addParticle({ type: 'flame', x: p.x - p.vx * 0.03, y: p.y - p.vy * 0.03, vx: -p.vx * 0.15, vy: -p.vy * 0.15, life: 0.16, maxLife: 0.16, size: 6, grav: 0, drag: 1 });
        }
        if (p.life <= 0) dead = true;
        var gyM = layerY(pl, p.x);
        var wgM = pl === 0 ? waterAt(p.x) : null;
        if (tgt && Math.hypot(p.x - tx, p.y - ty) < 24) { explode(p.x, p.y, p.dmg, p.aoe, pl); dead = true; }
        else if (!dead && ((!isNaN(gyM) && p.y > gyM) || (wgM && p.y > wgM.waterY))) { explode(p.x, Math.min(p.y, !isNaN(gyM) ? gyM : p.y), p.dmg, p.aoe, pl); dead = true; }
      }
      if (dead) ps.splice(i, 1);
    }
  }

  /* ── 부서지는 장애물 ────────────────────────────────────────────── */
  function damageObstacle(o, dmg) {
    if (!o || o.broken || dmg <= 0) return;
    o.hp -= dmg;
    o.wob = 1;
    if (o.hp <= 0) breakObstacle(o, (S.car && S.car.vx) || 0);
  }
  function breakObstacle(o, carVx) {
    if (o.broken) return;
    o.broken = true;
    var k = OBST_KINDS[o.kind] || OBST_KINDS.crate;
    var cx = o.x, cy = o.y - o.h * 0.5;
    var kind = o.kind === 'crate' ? 'wood' : (o.kind === 'drum' ? 'drum' : 'scrap');
    spawnDebris(cx, cy, kind, o.kind === 'wire' ? 10 : 14, -Math.sign(carVx || 1));
    if (o.kind === 'drum') {
      spawnSpark(cx, cy, 12, '#ffb84a');
      for (var i = 0; i < 4; i++) spawnSmoke(cx + (Math.random() - 0.5) * 20, cy, (Math.random() - 0.5) * 80, -60 - Math.random() * 60, 9 + Math.random() * 8, 0.7, 'rgba(90,86,96,');
    } else if (o.kind === 'wire') spawnSpark(cx, cy, 8, '#e8eef8');
    else { for (var j = 0; j < 4; j++) spawnDust(cx + (Math.random() - 0.5) * 30, o.y, (Math.random() - 0.5) * 60); }
    S.cam.shake = Math.max(S.cam.shake, 4);
    ZRAudio.play(o.kind === 'wire' ? 'crashMetal' : 'crate');
    SND.play(o.kind === 'crate' ? 'brick' : 'crash');
    if (S.run) {
      S.run.coins += k.coins;
      S.run.obstaclesBroken = (S.run.obstaclesBroken || 0) + 1;
      addText(cx, cy - 18, '+' + k.coins + ' 💥', '#ffd23d', 13);
    }
  }
  function updateObstacles(dt) {
    var c = S.car, st = S.stats, v = st.v;
    var cl = c.curLayer || 0;
    var carBottom = c.y + v.axleY + v.restExt + v.wheelR - 4;
    for (var i = 0; i < S.obstacles.length; i++) {
      var o = S.obstacles[i];
      if (o.broken) continue;
      if (o.cd > 0) o.cd -= dt;
      if (o.wob > 0) o.wob = Math.max(0, o.wob - dt * 4);
      if ((o.layer || 0) !== cl) continue;
      if (Math.abs(o.x - c.x) > 520) continue;
      var top = o.y - o.h;
      if (carBottom > top + 2 && carBottom < o.y + 30 && Math.abs(o.x - c.x) < v.len * 0.5 + o.w * 0.42 && o.cd <= 0) {
        var relSpeed = Math.abs(c.vx);
        var side = o.x >= c.x ? 'front' : 'rear';
        o.cd = 0.28;
        if (relSpeed > 85) {
          var odmg = (st.hitPower * 0.9 + 18) * (0.6 + relSpeed / 450) * (side === 'front' ? (1 + 0.08 * st.armor.front) : 1);
          damageObstacle(o, odmg);
          c.vx *= o.broken ? (o.kind === 'wire' ? 0.93 : 0.86) : 0.55;
          S.cam.shake = Math.max(S.cam.shake, 3.5);
          hurtCar(0.9 + relSpeed / 700, side, o.x, top);
          if (S.mode !== 'running') return;
        } else {
          c.vx *= 0.45;
          o.wob = 1;
          hurtCar(0.6, side, o.x, top);
          if (S.mode !== 'running') return;
        }
      }
    }
  }

  function updatePickups(dt) {
    var c = S.car, st = S.stats;
    var left = S.cam.x - 200, right = S.cam.x + W + 500;
    for (var i = 0; i < S.pickups.length; i++) {
      var p = S.pickups[i];
      if (p.taken) continue;
      if (p.x < left || p.x > right) continue;
      if (p.drop) {
        p.vy = (p.vy || 0) + GRAV * 0.7 * dt;
        p.y += p.vy * dt;
        var gy = zGy(p.layer || 0, p.x);
        if (p.y > gy - 18) { p.y = gy - 18; p.vy = 0; p.drop = false; }
      }
      if ((p.layer || 0) !== (c.curLayer || 0)) continue;
      var dx = c.x - p.x, dy = (c.y - 6) - p.y;
      var d = Math.hypot(dx, dy);
      if (d < 54) {
        if (p.kind === 'coin') {
          p.taken = true; S.run.coins += p.val;
          addText(p.x, p.y - 12, '+' + p.val, '#ffd23d', 14);
          spawnSpark(p.x, p.y, 4, '#ffd23d'); SND.play('pickup');
        } else if (p.kind === 'gem') {
          p.taken = true; S.run.minerals++; S.run.coins += p.val;
          addText(p.x, p.y - 12, '💎 +' + p.val, '#8de6ff', 15);
          spawnSpark(p.x, p.y, 8, '#8de6ff'); SND.play('pickup');
        } else if (p.kind === 'fuel') {
          if (c.fuel < st.fuelMax * 0.995) {
            p.taken = true;
            c.fuel = Math.min(st.fuelMax, c.fuel + st.fuelMax * p.val);
            addText(p.x, p.y - 14, '⛽ 연료 +' + Math.round(p.val * 100) + '%', '#8dffb8', 15);
            spawnSpark(p.x, p.y, 8, '#8dffb8'); SND.play('shield');
          }
        }
      }
    }
  }

  function updateParticles(dt) {
    var arr = S.particles;
    for (var i = arr.length - 1; i >= 0; i--) {
      var p = arr[i];
      p.life -= dt;
      if (p.life <= 0) { arr.splice(i, 1); continue; }
      if (p.grav) p.vy += p.grav * dt;
      if (p.drag) { p.vx *= Math.max(0, 1 - p.drag * dt); p.vy *= Math.max(0, 1 - p.drag * dt); }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.vrot) p.rot += p.vrot * dt;
      if (p.type === 'casing' && p.y > groundAt(p.x) - 2) { p.vy *= -0.35; p.vx *= 0.6; p.y = groundAt(p.x) - 2; }
    }
  }

  function updateCamera(dt) {
    var c = S.car; if (!c) return;
    var look = clamp(c.vx * 0.16, -90, 270);
    var tx = c.x - W * 0.30 + look;
    var ty = c.y - H * 0.62 + clamp(c.vy * 0.05, -60, 95);
    // 점프 중에도 지면·계곡이 화면 아래(84%)에 남도록 카메라 높이를 제한 (계곡 깊은 바닥은 무시)
    var gyC = Math.min(groundAt(c.x - 100), groundAt(c.x + 150));
    if (gyC > 300) gyC = Math.min(groundAt(c.x - 240), groundAt(c.x + 260));
    if (gyC < 300) {
      var stayLow = gyC - H * 0.84;
      if (ty < stayLow) ty = stayLow;
    }
    S.cam.x += (tx - S.cam.x) * (1 - Math.exp(-6.5 * dt));
    S.cam.y += (ty - S.cam.y) * (1 - Math.exp(-4.6 * dt));
  }

  function update(dt) {
    if (S.destroyed) return;
    S.time += dt;
    if (S.cam.shake > 0) S.cam.shake = Math.max(0, S.cam.shake - dt * (18 + S.cam.shake * 4));
    if (S.mode === 'running') {
      if (!S.shopPaused) {
        S.run.time += dt;
        updateCar(dt, true);
        if (S.mode === 'running') { updateZombies(dt); if (S.mode === 'running') updateWeapons(dt); }
        if (S.mode === 'running') {
          updateObstacles(dt);
          if (S.mode === 'running') { updateProjectiles(dt); updatePickups(dt); }
        }
      }
    } else if (S.mode === 'ended') {
      updateCar(dt, false);
      updateProjectiles(dt);
    }
    updateParticles(dt);
    updateCamera(dt);
    if (S.lightFlash > 0) S.lightFlash = Math.max(0, S.lightFlash - dt * 3.4);
    if (S.mode === 'running' && !S.shopPaused && ST) {
      var wxc = curWeather();
      if (wxc.lightning) {
        S.lightT -= dt;
        if (S.lightT <= 0) { S.lightT = 3.5 + Math.random() * 5; S.lightFlash = 1; SND.play('boom'); }
      }
    }
    ZRAudio.tick(dt);
    S.hudT -= dt;
    if (S.hudT <= 0) { updateHud(); S.hudT = 0.08; }
  }

  /* ── 캔버스 그리기 유틸 ─────────────────────────────────────────── */
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(Math.abs(r) || 0, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  var STARS = (function () {
    var r = makeRng(4242), arr = [];
    for (var i = 0; i < 120; i++) arr.push({ x: r() * W, y: r() * H * 0.62, s: 0.6 + r() * 1.7, ph: r() * TAU, sp: 0.5 + r() * 2.2 });
    return arr;
  })();
  var CITY = (function () {
    var r = makeRng(777), arr = [], x = 0;
    for (var i = 0; i < 54; i++) {
      var w = 34 + r() * 66, h = 34 + r() * 120;
      arr.push({ x: x, w: w, h: h, seed: r() * 1000, broken: r() < 0.32, ant: r() < 0.24 });
      x += w + 3 + r() * 14;
    }
    return { span: x, arr: arr };
  })();

  function drawSky(ctx, t) {
    var wx = curWeather();
    var g = ctx.createLinearGradient(0, 0, 0, H);
    for (var i = 0; i < wx.sky.length; i++) g.addColorStop(wx.sky[i][0], wx.sky[i][1]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (wx.stars > 0) {
      for (var s = 0; s < STARS.length; s++) {
        var st = STARS[s];
        var a = (0.25 + 0.6 * Math.abs(Math.sin(t * st.sp + st.ph))) * wx.stars;
        ctx.fillStyle = 'rgba(220,235,255,' + a.toFixed(2) + ')';
        ctx.fillRect(st.x, st.y, st.s, st.s);
      }
    }
    if (wx.celestial === 'moon') {
      var mx = W * 0.77 - ((S.cam.x * 0.006) % 120), my = 92;
      var halo = ctx.createRadialGradient(mx, my, 20, mx, my, 150);
      halo.addColorStop(0, 'rgba(200,225,255,.30)');
      halo.addColorStop(0.45, 'rgba(160,190,255,.10)');
      halo.addColorStop(1, 'rgba(160,190,255,0)');
      ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(mx, my, 150, 0, TAU); ctx.fill();
      ctx.fillStyle = '#e6eefc'; ctx.beginPath(); ctx.arc(mx, my, 44, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(196,208,234,.62)';
      ctx.beginPath(); ctx.arc(mx - 15, my - 6, 8, 0, TAU); ctx.arc(mx + 10, my + 14, 9, 0, TAU); ctx.arc(mx + 18, my - 13, 4, 0, TAU); ctx.arc(mx - 22, my + 18, 3.2, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(120,140,190,.28)';
      ctx.beginPath(); ctx.arc(mx + 3, my + 1, 5.5, 0, TAU); ctx.arc(mx - 25, my - 17, 3.5, 0, TAU); ctx.fill();
    } else if (wx.celestial === 'sun') {
      /* 황폐한 석양 사막: 큰 주황 해 + 지평선 띠 + 열기 */
      var sx0 = W * 0.74 - ((S.cam.x * 0.006) % 160), sy0 = 176;
      var sh = ctx.createRadialGradient(sx0, sy0, 24, sx0, sy0, 250);
      sh.addColorStop(0, 'rgba(255,236,170,.85)');
      sh.addColorStop(0.3, 'rgba(255,178,80,.5)');
      sh.addColorStop(0.65, 'rgba(255,120,60,.2)');
      sh.addColorStop(1, 'rgba(255,110,60,0)');
      ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(sx0, sy0, 250, 0, TAU); ctx.fill();
      var sg = ctx.createLinearGradient(0, sy0 - 78, 0, sy0 + 78);
      sg.addColorStop(0, '#fff6c8'); sg.addColorStop(0.5, '#ffd166'); sg.addColorStop(1, '#ff8a3c');
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sx0, sy0, 76, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,110,70,.5)';
      ctx.fillRect(sx0 - 70, sy0 + 16, 140, 5); ctx.fillRect(sx0 - 62, sy0 + 30, 124, 4); ctx.fillRect(sx0 - 46, sy0 + 44, 92, 4);
      /* 먼 사막 메사 실루엣 */
      ctx.fillStyle = wx.mid;
      var mo = -(S.cam.x * 0.035 % 520);
      for (var t2 = 0; t2 < 2; t2++) {
        var ox = mo + t2 * 520;
        ctx.beginPath();
        ctx.moveTo(ox, 372); ctx.lineTo(ox + 70, 372); ctx.lineTo(ox + 92, 332); ctx.lineTo(ox + 178, 330);
        ctx.lineTo(ox + 196, 372); ctx.lineTo(ox + 300, 372); ctx.lineTo(ox + 330, 344); ctx.lineTo(ox + 414, 344);
        ctx.lineTo(ox + 440, 372); ctx.lineTo(ox + 520, 372); ctx.closePath(); ctx.fill();
      }
    }
    /* 구름 */
    var cloudN = wx.rainFx ? 7 : 5;
    for (var c = 0; c < cloudN; c++) {
      var cx2 = ((c * 226 - S.cam.x * 0.02 + t * (wx.snowFx ? 26 : (wx.rainFx ? 16 : 6 + c * 2))) % (W + 320) + W + 320) % (W + 320) - 160;
      var cy2 = (wx.rainFx ? 40 : (wx.snowFx ? 58 : 70)) + c * 26 + Math.sin(c * 1.7) * 16;
      var ca = Math.max(0.12, wx.cloudA - c * 0.05);
      ctx.fillStyle = wx.cloud + ca.toFixed(2) + ')';
      ctx.beginPath(); ctx.ellipse(cx2, cy2, 110, wx.rainFx ? 20 : 16, 0, 0, TAU); ctx.ellipse(cx2 + 60, cy2 + 8, 70, 12, 0, 0, TAU); ctx.fill();
    }
    if (wx.id === 'snow') {
      var fg = ctx.createLinearGradient(0, 250, 0, 420);
      fg.addColorStop(0, 'rgba(236,244,252,0)'); fg.addColorStop(1, 'rgba(236,244,252,.5)');
      ctx.fillStyle = fg; ctx.fillRect(0, 250, W, 170);
    } else if (wx.id === 'night') {
      var ngl = ctx.createLinearGradient(0, 300, 0, 420);
      ngl.addColorStop(0, 'rgba(255,60,140,0)'); ngl.addColorStop(1, 'rgba(255,60,140,.13)');
      ctx.fillStyle = ngl; ctx.fillRect(0, 300, W, 120);
      var ngl2 = ctx.createLinearGradient(0, 300, 0, 420);
      ngl2.addColorStop(0, 'rgba(60,220,255,0)'); ngl2.addColorStop(1, 'rgba(60,220,255,.10)');
      ctx.fillStyle = ngl2; ctx.fillRect(0, 300, W, 120);
    }
  }

  function drawFarCity(ctx, camx, t) {
    var wx = curWeather();
    var span = CITY.span;
    var off = -((camx * 0.10) % span); if (off > 0) off -= span;
    var baseY = 382;
    for (var tile = 0; tile < 2; tile++) {
      var ox = off + tile * span;
      for (var i = 0; i < CITY.arr.length; i++) {
        var b = CITY.arr[i], bx = ox + b.x;
        if (bx > W + 30 || bx + b.w < -30) continue;
        var top = baseY - b.h;
        ctx.fillStyle = wx.far;
        ctx.beginPath(); ctx.moveTo(bx, baseY); ctx.lineTo(bx, top);
        if (b.broken) {
          var steps = 5;
          for (var k = 1; k <= steps; k++) {
            ctx.lineTo(bx + b.w * (k / steps), top + (hash1(b.seed + k * 3.3) - 0.3) * 26);
          }
        } else ctx.lineTo(bx + b.w, top);
        ctx.lineTo(bx + b.w, baseY); ctx.closePath(); ctx.fill();
        ctx.fillStyle = wx.farRim; ctx.fillRect(bx, top, b.w, 2);
        if (b.ant) {
          ctx.fillStyle = wx.far; ctx.fillRect(bx + b.w * 0.5 - 1, top - 22, 2, 22);
          ctx.fillStyle = (hash1(b.seed + 3) < 0.5 ? '#ff5a5a' : '#ffcf6a');
          ctx.fillRect(bx + b.w * 0.5 - 2, top - 25, 4, 3);
        }
        for (var wy = top + 9; wy < baseY - 8; wy += 10) {
          for (var wxx = bx + 4; wxx < bx + b.w - 6; wxx += 8) {
            var hv = hash1(b.seed + wxx * 0.37 + wy * 0.71);
            if (hv > wx.winMin) {
              var fl = hv > Math.min(0.985, wx.winMin + 0.14) ? (0.4 + 0.6 * Math.abs(Math.sin(t * 3 + hv * 40))) : 1;
              var hot = hv > wx.winMin + 0.07;
              ctx.fillStyle = (hot ? wx.winA : wx.winB) + ((hot ? 0.75 : 0.5) * fl).toFixed(2) + ')';
              ctx.fillRect(wxx, wy, 3, 4);
            }
          }
        }
      }
    }
  }

  function drawMidLayer(ctx, camx, t) {
    var wx = curWeather();
    ctx.beginPath(); ctx.moveTo(-20, H);
    for (var sx = -20; sx <= W + 20; sx += 24) {
      var u = camx * 0.26 + sx;
      var y = 364 - (42 + 26 * Math.sin(u * 0.0034 + 1.2) + 15 * Math.sin(u * 0.0085 + 0.4) + 7 * Math.sin(u * 0.019 + 2.1));
      ctx.lineTo(sx, y);
    }
    ctx.lineTo(W + 20, H); ctx.closePath(); ctx.fillStyle = wx.mid; ctx.fill();
    /* 부서진 고가도로 실루엣 */
    var span = 1400, off = -((camx * 0.34) % span); if (off > 0) off -= span;
    for (var tile = 0; tile < 2; tile++) {
      var ox = off + tile * span;
      for (var seg = 0; seg < 7; seg++) {
        var sx2 = ox + seg * 200;
        if (sx2 > W + 60 || sx2 + 210 < -60) continue;
        var broken = hash1(seg * 7.7 + tile * 3.1) < 0.32;
        ctx.fillStyle = wx.viaduct;
        ctx.fillRect(sx2 + 22, 330, 14, 74);
        ctx.fillRect(sx2 + 162, 330, 14, 74);
        ctx.fillRect(sx2 - 4, 318, broken ? 104 + hash1(seg * 1.3) * 44 : 206, 10);
        ctx.fillRect(sx2, 310, 3, 8); ctx.fillRect(sx2 + 62, 310, 3, 8); ctx.fillRect(sx2 + 140, 310, 3, 8);
        if (broken) {
          ctx.strokeStyle = wx.viaduct; ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.moveTo(sx2 + 108, 326); ctx.lineTo(sx2 + 112 + hash1(seg) * 12, 344); ctx.stroke();
        }
      }
    }
    var gg = ctx.createLinearGradient(0, 300, 0, 430);
    gg.addColorStop(0, 'rgba(' + wx.haze + ',0)'); gg.addColorStop(1, 'rgba(' + wx.haze + ',' + wx.hazeA + ')');
    ctx.fillStyle = gg; ctx.fillRect(0, 300, W, 130);
  }

  function drawDeadTreeShape(ctx, s, color) {
    ctx.save();
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineCap = 'round';
    ctx.lineWidth = 9 * s;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-5 * s, -40 * s, 2 * s, -84 * s); ctx.stroke();
    ctx.lineWidth = 4.5 * s;
    ctx.beginPath(); ctx.moveTo(-1 * s, -52 * s); ctx.quadraticCurveTo(-24 * s, -66 * s, -34 * s, -92 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(1 * s, -64 * s); ctx.quadraticCurveTo(20 * s, -76 * s, 30 * s, -104 * s); ctx.stroke();
    ctx.lineWidth = 2.4 * s;
    ctx.beginPath(); ctx.moveTo(-18 * s, -66 * s); ctx.quadraticCurveTo(-28 * s, -70 * s, -40 * s, -76 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(14 * s, -78 * s); ctx.quadraticCurveTo(26 * s, -84 * s, 40 * s, -86 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(2 * s, -84 * s); ctx.quadraticCurveTo(-4 * s, -98 * s, -12 * s, -108 * s); ctx.stroke();
    ctx.restore();
  }

  function drawCactusShape(ctx, s, color, t) {
    ctx.save();
    ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    var w = 15 * s;
    rr(ctx, -w / 2, -78 * s, w, 78 * s + 4, w / 2); ctx.fill();
    ctx.lineWidth = w * 0.78;
    ctx.beginPath(); ctx.moveTo(-w * 0.5, -44 * s); ctx.quadraticCurveTo(-26 * s, -44 * s, -26 * s, -58 * s); ctx.lineTo(-26 * s, -74 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(w * 0.5, -34 * s); ctx.quadraticCurveTo(24 * s, -34 * s, 24 * s, -48 * s); ctx.lineTo(24 * s, -60 * s); ctx.stroke();
    ctx.restore();
  }

  function drawNearLayer(ctx, camx, t) {
    var wx = curWeather();
    var span = 1250, off = -((camx * 0.58) % span); if (off > 0) off -= span;
    var baseY = 388;
    for (var tile = 0; tile < 2; tile++) {
      var ox = off + tile * span;
      for (var i = 0; i < 6; i++) {
        var ix = ox + i * 205 + hash1(i * 3.3 + tile) * 90;
        if (ix < -90 || ix > W + 90) continue;
        var kind = Math.floor(hash1(i * 5.9 + 2) * 5);
        if (wx.id === 'day' && kind === 3) kind = 4;
        if (wx.id !== 'day' && kind === 4) kind = 0;
        ctx.save(); ctx.translate(ix, baseY);
        if (kind === 0) drawDeadTreeShape(ctx, 1.15 + hash1(i) * 0.5, wx.near);
        else if (kind === 1) {
          ctx.strokeStyle = wx.near; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -130); ctx.lineTo(26, -130); ctx.stroke();
          var fl = Math.abs(Math.sin(t * 2 + i * 1.7)) > 0.16 ? 1 : 0.3;
          ctx.fillStyle = 'rgba(' + wx.lamp + ',' + (0.17 * fl).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(28, -126, 26, 0, TAU); ctx.fill();
          ctx.fillStyle = 'rgba(255,235,170,' + (0.85 * fl).toFixed(2) + ')'; ctx.fillRect(22, -131, 12, 5);
        } else if (kind === 2) {
          ctx.fillStyle = wx.near; rr(ctx, -46, -30, 92, 28, 8); ctx.fill(); rr(ctx, -26, -48, 48, 22, 8); ctx.fill();
          ctx.beginPath(); ctx.arc(-26, -2, 12, 0, TAU); ctx.arc(26, -2, 12, 0, TAU); ctx.fill();
          ctx.fillStyle = wx.nearWin + '0.2)'; ctx.fillRect(-18, -42, 14, 8);
        } else if (kind === 4) {
          drawCactusShape(ctx, 1.05 + hash1(i * 2.1) * 0.45, wx.near, t);
        } else {
          ctx.fillStyle = wx.near;
          ctx.beginPath(); ctx.moveTo(-40, 0); ctx.lineTo(-40, -70); ctx.lineTo(-22, -70); ctx.lineTo(-16, -92); ctx.lineTo(6, -88); ctx.lineTo(10, -64); ctx.lineTo(42, -62); ctx.lineTo(42, 0); ctx.closePath(); ctx.fill();
          ctx.fillStyle = wx.nearWin + '0.22)'; ctx.fillRect(-10, -58, 10, 12); ctx.fillRect(20, -40, 10, 12);
        }
        ctx.restore();
      }
    }
  }

  /* ── 지형 표면 장식 ─────────────────────────────────────────────── */
  function drawStreetLamp(ctx, x, gy, t, s) {
    var hgt = 96 + s * 14;
    ctx.strokeStyle = '#1b2032'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, gy); ctx.lineTo(x, gy - hgt); ctx.quadraticCurveTo(x, gy - hgt - 12, x + 16, gy - hgt - 12); ctx.stroke();
    ctx.fillStyle = '#2c3348'; rr(ctx, x + 8, gy - hgt - 15, 18, 7, 3); ctx.fill();
    var fl = Math.abs(Math.sin(t * 2.1 + x * 0.013)) > 0.14 ? 1 : 0.25;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var lg = ctx.createLinearGradient(0, gy - hgt - 10, 0, gy);
    lg.addColorStop(0, 'rgba(255,210,120,' + (0.24 * fl) + ')'); lg.addColorStop(1, 'rgba(255,210,120,0)');
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.moveTo(x + 12, gy - hgt - 10); ctx.lineTo(x + 24, gy - hgt - 10); ctx.lineTo(x + 86, gy); ctx.lineTo(x - 52, gy); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(255,236,170,' + (0.9 * fl) + ')'; rr(ctx, x + 10, gy - hgt - 13, 14, 4, 2); ctx.fill();
  }
  function drawWreck(ctx, x, gy, s) {
    ctx.save(); ctx.translate(x, gy); ctx.rotate((s - 0.5) * 0.12);
    ctx.fillStyle = '#231f34'; rr(ctx, -46, -26, 92, 22, 6); ctx.fill();
    rr(ctx, -24, -42, 46, 20, 6); ctx.fill();
    ctx.fillStyle = '#120f1d';
    rr(ctx, -18, -38, 16, 11, 3); ctx.fill(); rr(ctx, 2, -38, 14, 11, 3); ctx.fill();
    ctx.strokeStyle = '#0c0a16'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-24, -24); ctx.lineTo(-18, -18); ctx.lineTo(-22, -12); ctx.stroke();
    ctx.fillStyle = '#1a1626'; ctx.beginPath(); ctx.arc(-28, -4, 9, 0, TAU); ctx.arc(28, -4, 9, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(200,90,60,.5)'; ctx.fillRect(-46, -24, 92, 3);
    ctx.restore();
  }
  function drawBarrel(ctx, x, gy, s) {
    ctx.save(); ctx.translate(x, gy);
    ctx.fillStyle = s < 0.5 ? '#3d4b3a' : '#4a3a3a'; rr(ctx, -10, -26, 20, 26, 4); ctx.fill();
    ctx.strokeStyle = '#0e1118'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#8fa24a'; ctx.fillRect(-10, -16, 20, 4); ctx.fillRect(-10, -8, 20, 2);
    ctx.fillStyle = 'rgba(150,220,90,.5)'; ctx.fillRect(-7, -23, 14, 3);
    ctx.restore();
  }
  function drawWarnSign(ctx, x, gy, s) {
    ctx.strokeStyle = '#2a2f44'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x, gy); ctx.lineTo(x, gy - 44); ctx.stroke();
    ctx.fillStyle = s < 0.5 ? '#ffcf3d' : '#ff6b4d';
    ctx.beginPath(); ctx.moveTo(x, gy - 70); ctx.lineTo(x + 17, gy - 40); ctx.lineTo(x - 17, gy - 40); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#1a1226'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#1a1226'; ctx.font = '900 15px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', x, gy - 48);
  }
  function drawRock(ctx, x, gy, s) {
    ctx.fillStyle = '#2c2a3a';
    ctx.beginPath(); ctx.moveTo(x - 16 - s * 6, gy); ctx.lineTo(x - 10, gy - 12 - s * 6); ctx.lineTo(x + 2, gy - 17 - s * 5); ctx.lineTo(x + 14, gy - 8); ctx.lineTo(x + 18 + s * 4, gy); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.beginPath(); ctx.moveTo(x - 8, gy - 11); ctx.lineTo(x + 2, gy - 16); ctx.lineTo(x + 6, gy - 11); ctx.closePath(); ctx.fill();
  }
  function drawHazard(ctx, x, gy) {
    ctx.strokeStyle = '#2a2f44'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x, gy); ctx.lineTo(x, gy - 26); ctx.stroke();
    ctx.save(); ctx.translate(x, gy - 34);
    rr(ctx, -24, -10, 48, 14, 3); ctx.fillStyle = '#ffcf3d'; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = '#181414';
    for (var k = -30; k < 34; k += 12) { ctx.beginPath(); ctx.moveTo(k, 6); ctx.lineTo(k + 6, 6); ctx.lineTo(k + 16, -12); ctx.lineTo(k + 10, -12); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    ctx.strokeStyle = '#1a1226'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.restore();
  }
  function drawJumpSign(ctx, x, gy, t) {
    var b = Math.sin(t * 4) * 2;
    ctx.strokeStyle = '#2a2f44'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(x, gy); ctx.lineTo(x, gy - 52); ctx.stroke();
    ctx.fillStyle = '#128f57'; rr(ctx, x - 30, gy - 78 + b, 62, 24, 5); ctx.fill();
    ctx.strokeStyle = '#06200f'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = '#d8ffe8'; ctx.font = '900 12px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('JUMP ➜', x + 1, gy - 65 + b);
  }
  function drawBridgeStub(ctx, xa, xb, y, dir) {
    ctx.fillStyle = '#3c4358'; ctx.fillRect(xa, y - 4, xb - xa, 11);
    ctx.fillStyle = '#8a94b8'; ctx.fillRect(xa, y - 5, xb - xa, 2);
    ctx.fillStyle = '#22283a';
    for (var px = xa + 6; px < xb - 4; px += 14) ctx.fillRect(px, y - 24, 2.5, 20);
    ctx.fillRect(xa, y - 25, xb - xa, 2.5);
    // broken edge notch
    ctx.fillStyle = '#07060f';
    var ex = dir > 0 ? xb : xa;
    ctx.beginPath(); ctx.moveTo(ex, y - 5); ctx.lineTo(ex - dir * 12, y - 2); ctx.lineTo(ex, y + 8); ctx.closePath(); ctx.fill();
  }

  function drawSigns(ctx, t, left, right) {
    if (!ST) return;
    for (var i = 0; i < ST.signs.length; i++) {
      var s = ST.signs[i];
      if (s.x < left - 50 || s.x > right + 50) continue;
      var gy = groundAt(s.x);
      var h = s.big ? 64 : 48;
      ctx.fillStyle = '#2a2f44'; ctx.fillRect(s.x - 2, gy - h, 4, h);
      var bw = s.big ? 68 : 52, bh = s.big ? 25 : 20;
      ctx.fillStyle = s.big ? '#ffd23d' : '#dfe6f7';
      rr(ctx, s.x - bw / 2, gy - h - bh + 4, bw, bh, 5); ctx.fill();
      ctx.strokeStyle = '#1a2040'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.fillStyle = '#1a2040'; ctx.font = '900 ' + (s.big ? 14 : 11.5) + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(s.m + 'm', s.x, gy - h - bh / 2 + 4);
    }
  }

  function drawDecors(ctx, t, left, right) {
    if (!ST) return;
    for (var i = 0; i < ST.decors.length; i++) {
      var d = ST.decors[i];
      if (d.x < left - 150 || d.x > right + 150) continue;
      var gy = groundAt(d.x);
      switch (d.kind) {
        case 'lamp': drawStreetLamp(ctx, d.x, gy, t, d.s); break;
        case 'wreck': drawWreck(ctx, d.x, gy, d.s); break;
        case 'barrel': drawBarrel(ctx, d.x, gy, d.s); break;
        case 'sign': drawWarnSign(ctx, d.x, gy, d.s); break;
        case 'tree': ctx.save(); ctx.translate(d.x, gy); drawDeadTreeShape(ctx, 0.85 + d.s * 0.8, '#0c0f1d'); ctx.restore(); break;
        case 'rock': drawRock(ctx, d.x, gy, d.s); break;
        case 'hazard': drawHazard(ctx, d.x, gy); break;
        case 'jumpsign': drawJumpSign(ctx, d.x, gy, t); break;
        case 'underpasssign': drawUnderpassSign(ctx, d.x, gy, t); break;
        case 'overpasssign': drawOverpassSign(ctx, d.x, gy, t); break;
      }
    }
  }

  function drawSafeZone(ctx, t, left, right) {
    if (!ST) return;
    var gx = ST.goalX;
    if (gx + 1400 < left || gx - 260 > right) return;
    var gy = groundAt(gx);
    // glowing safe line
    ctx.save();
    var glow = 0.55 + 0.35 * Math.sin(t * 4);
    ctx.shadowColor = '#5dff9a'; ctx.shadowBlur = 18;
    ctx.fillStyle = 'rgba(120,255,170,' + (0.55 + glow * 0.35) + ')';
    ctx.fillRect(gx - 4, gy - 110, 8, 112);
    ctx.restore();
    ctx.fillStyle = 'rgba(90,255,160,.18)'; ctx.fillRect(gx, gy - 7, 820, 8);
    // fence
    for (var fx = gx + 12; fx < gx + 820; fx += 58) {
      var fgy = groundAt(fx);
      ctx.fillStyle = '#1c2438'; ctx.fillRect(fx, fgy - 46, 5, 46);
      ctx.strokeStyle = 'rgba(150,170,210,.4)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(fx, fgy - 42); ctx.lineTo(fx + 58, fgy - 42); ctx.moveTo(fx, fgy - 26); ctx.lineTo(fx + 58, fgy - 26); ctx.moveTo(fx, fgy - 10); ctx.lineTo(fx + 58, fgy - 10); ctx.stroke();
      ctx.strokeStyle = 'rgba(150,170,210,.45)';
      ctx.beginPath(); ctx.moveTo(fx, fgy - 44); ctx.lineTo(fx + 14, fgy - 12); ctx.stroke();
    }
    // watchtower
    var tx = gx + 64, ty = groundAt(tx);
    ctx.fillStyle = '#162033'; ctx.fillRect(tx - 34, ty - 150, 68, 150);
    ctx.fillStyle = '#1e2c46'; ctx.fillRect(tx - 44, ty - 176, 88, 34);
    ctx.fillStyle = '#0c1424'; ctx.fillRect(tx - 34, ty - 168, 68, 16);
    ctx.fillStyle = '#ffd66b'; ctx.fillRect(tx - 30, ty - 166, 12, 12); ctx.fillRect(tx + 18, ty - 166, 12, 12);
    ctx.fillStyle = '#2c3d5e'; ctx.beginPath(); ctx.moveTo(tx - 52, ty - 176); ctx.lineTo(tx, ty - 202); ctx.lineTo(tx + 52, ty - 176); ctx.closePath(); ctx.fill();
    // banner
    ctx.fillStyle = '#0f6b48'; rr(ctx, tx - 86, ty - 124, 172, 42, 6); ctx.fill();
    ctx.strokeStyle = '#9dffc2'; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.fillStyle = '#d8ffe8'; ctx.font = '900 15px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('안전지대 SAFE ZONE', tx, ty - 108);
    ctx.fillStyle = '#9dffc2'; ctx.font = '900 10px ' + FONT;
    ctx.fillText('STAGE ' + ST.idx + ' · ' + fmtNum(ST.goalM) + 'm', tx, ty - 92);
    // green cross emblem
    ctx.fillStyle = '#0f6b48'; ctx.beginPath(); ctx.arc(tx, ty - 146, 12, 0, TAU); ctx.fill();
    ctx.fillStyle = '#c8ffe0'; ctx.fillRect(tx - 7, ty - 149, 14, 6); ctx.fillRect(tx - 3, ty - 153, 6, 14);
    // flag
    ctx.strokeStyle = '#55617f'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(tx - 44, ty - 202); ctx.lineTo(tx - 44, ty - 262); ctx.stroke();
    ctx.fillStyle = '#38e08a';
    ctx.beginPath(); ctx.moveTo(tx - 44, ty - 262);
    ctx.quadraticCurveTo(tx - 28, ty - 254 + Math.sin(t * 5) * 4, tx - 12, ty - 258);
    ctx.lineTo(tx - 12, ty - 238); ctx.quadraticCurveTo(tx - 28, ty - 234 + Math.sin(t * 5) * 4, tx - 44, ty - 240); ctx.closePath(); ctx.fill();
    // spotlights
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var s = 0; s < 2; s++) {
      var sx = tx + (s ? 30 : -30), sy = ty - 170;
      var lg = ctx.createLinearGradient(sx, sy, sx - 190, sy - 170);
      lg.addColorStop(0, 'rgba(180,255,210,.28)'); lg.addColorStop(1, 'rgba(180,255,210,0)');
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - 210, sy - 230); ctx.lineTo(sx - 230, sy - 130); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function drawGaps(ctx, t, left, right) {
    if (!ST) return;
    for (var i = 0; i < ST.gaps.length; i++) {
      var g = ST.gaps[i];
      if (g.x1 < left || g.x0 > right) continue;
      // pit back
      ctx.fillStyle = '#07060f'; ctx.fillRect(g.x0, g.waterY - 10, g.x1 - g.x0, 760);
      // water body
      var wg = ctx.createLinearGradient(0, g.waterY, 0, g.waterY + 260);
      wg.addColorStop(0, 'rgba(44,156,186,.9)'); wg.addColorStop(0.35, 'rgba(18,80,122,.94)'); wg.addColorStop(1, 'rgba(6,18,46,.98)');
      ctx.fillStyle = wg; ctx.fillRect(g.x0, g.waterY, g.x1 - g.x0, 660);
      ctx.save();
      ctx.beginPath(); ctx.rect(g.x0, g.waterY - 6, g.x1 - g.x0, 660); ctx.clip();
      for (var k = 0; k < 3; k++) {
        ctx.beginPath();
        for (var wx = g.x0 - 8; wx <= g.x1 + 8; wx += 8) {
          var wy = g.waterY + k * 5 + Math.sin(wx * 0.06 + t * (2.2 + k * 0.7) + k) * (2.3 - k * 0.5);
          if (wx === g.x0 - 8) ctx.moveTo(wx, wy); else ctx.lineTo(wx, wy);
        }
        ctx.strokeStyle = k === 0 ? 'rgba(170,240,255,.72)' : 'rgba(130,210,255,.25)';
        ctx.lineWidth = k === 0 ? 2.4 : 1.5; ctx.stroke();
      }
      for (var s = 0; s < 6; s++) {
        var rx = g.x0 + (g.x1 - g.x0) * (0.15 + 0.7 * hash1(i * 9 + s));
        var ry = g.waterY + 12 + s * 9 + Math.sin(t * 2 + s) * 2;
        ctx.fillStyle = 'rgba(220,245,255,' + (0.16 + 0.12 * Math.sin(t * 2.4 + s)).toFixed(2) + ')';
        ctx.fillRect(rx - 12 - s * 2, ry, 24 + s * 4, 2);
      }
      ctx.restore();
      // cliff edges
      ctx.fillStyle = '#1a1326';
      ctx.fillRect(g.x0 - 2, g.lipY - 4, 5, 44);
      ctx.fillRect(g.x1 - 3, g.farY - 4, 5, 44);
      if (g.kind === 'bridge') {
        var stub = Math.min(92, (g.x1 - g.x0) * 0.27);
        drawBridgeStub(ctx, g.x0 - stub * 0.55, g.x0 + stub, g.lipY, 1);
        drawBridgeStub(ctx, g.x1 - stub, g.x1 + stub * 0.55, g.farY, -1);
        ctx.strokeStyle = '#3b3b4d'; ctx.lineWidth = 2;
        for (var rb = 0; rb < 4; rb++) {
          var bx = g.x0 + stub - 4 - rb * 6;
          ctx.beginPath(); ctx.moveTo(bx, g.lipY); ctx.quadraticCurveTo(bx + 4, g.lipY + 14 + rb * 3, bx - 2 + rb, g.lipY + 24 + rb * 5); ctx.stroke();
          var bx2 = g.x1 - stub + 4 + rb * 6;
          ctx.beginPath(); ctx.moveTo(bx2, g.farY); ctx.quadraticCurveTo(bx2 - 4, g.farY + 14 + rb * 3, bx2 + 2 - rb, g.farY + 24 + rb * 5); ctx.stroke();
        }
        // support pier down into water
        ctx.fillStyle = '#2a3044'; ctx.fillRect(g.x0 + stub + 26, g.lipY + 6, 14, 120); ctx.fillRect(g.x1 - stub - 40, g.farY + 6, 14, 120);
      }
    }
  }

  function drawPickups(ctx, t, left, right) {
    for (var i = 0; i < S.pickups.length; i++) {
      var p = S.pickups[i];
      if (p.taken) continue;
      if (p.x < left - 60 || p.x > right + 60) continue;
      var bob = Math.sin(t * 3 + p.ph) * 4;
      var y = p.y + bob;
      if (p.kind === 'coin') {
        ctx.save(); ctx.translate(p.x, y);
        ctx.shadowColor = 'rgba(255,200,60,.8)'; ctx.shadowBlur = 10;
        var cg = ctx.createLinearGradient(-9, -9, 9, 9); cg.addColorStop(0, '#fff3a8'); cg.addColorStop(0.5, '#ffc83d'); cg.addColorStop(1, '#c27a08');
        ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(0, 0, 10, 0, TAU); ctx.fill();
        ctx.shadowBlur = 0; ctx.strokeStyle = '#7a4a04'; ctx.lineWidth = 2; ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, TAU); ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'gem') {
        ctx.save(); ctx.translate(p.x, y);
        ctx.shadowColor = 'rgba(90,220,255,.9)'; ctx.shadowBlur = 12;
        ctx.fillStyle = '#8de6ff'; ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(10, -3); ctx.lineTo(0, 12); ctx.lineTo(-10, -3); ctx.closePath(); ctx.fill();
        ctx.shadowBlur = 0; ctx.strokeStyle = '#1a4f8a'; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(4, -3); ctx.lineTo(0, 2); ctx.lineTo(-4, -3); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#3aa8e8'; ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(10, -3); ctx.lineTo(4, -3); ctx.lineTo(0, 2); ctx.closePath(); ctx.fill();
        ctx.restore();
      } else if (p.kind === 'fuel') {
        ctx.save(); ctx.translate(p.x, y);
        var pulse = 0.5 + 0.5 * Math.sin(t * 5 + p.ph);
        ctx.strokeStyle = 'rgba(120,255,170,' + (0.35 + pulse * 0.4).toFixed(2) + ')'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(0, 0, 21 + pulse * 4, 0, TAU); ctx.stroke();
        ctx.fillStyle = '#d8353f'; rr(ctx, -11, -14, 22, 28, 4); ctx.fill(); ctx.strokeStyle = '#5e0f16'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#8f1c24'; ctx.fillRect(-4, -18, 8, 5);
        ctx.strokeStyle = '#8f1c24'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-8, -14); ctx.lineTo(-8, -21); ctx.lineTo(0, -21); ctx.stroke();
        ctx.fillStyle = '#ffe27a'; ctx.font = '900 14px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('⛽', 0, 1);
        ctx.restore();
      }
    }
  }

  /* ── 좀비 그리기 ────────────────────────────────────────────────── */
  function drawZombie(ctx, z, t) {
    var ty = ZTYPES[z.type];
    var h = ty.h;
    var x = z.cling ? z.clingX : z.x;
    var y = z.cling ? z.clingY + 14 : z.y;
    var chasing = z.state === 'chase' || z.cling;
    var ph = z.phase + S.time * (chasing ? (z.type === 'runner' ? 16 : (z.type === 'brute' ? 7 : 9)) : 1.6) + z.wob;
    ctx.save();
    ctx.translate(x, y);
    if (z.cling) ctx.rotate(0.32 * (z.offX >= 0 ? 1 : -1));
    if (z.facing < 0) ctx.scale(-1, 1);
    if (!z.cling) { ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(0, 2, h * 0.24, h * 0.07, 0, 0, TAU); ctx.fill(); }
    var skin = '#86b35a', cloth = '#5d4f74', clothD = '#3b3150', pants = '#2f3549', eye = '#ff4646';
    if (z.type === 'runner') { skin = '#9cc56a'; cloth = '#a23a3a'; clothD = '#6b2020'; pants = '#262b3d'; eye = '#ffd23d'; }
    else if (z.type === 'brute') { skin = '#7d9a66'; cloth = '#4a4f5e'; clothD = '#2c303c'; pants = '#232733'; eye = '#ff6a3d'; }
    else if (z.type === 'alpha') { skin = '#6a8f55'; cloth = '#3a1c2a'; clothD = '#1e0e16'; pants = '#1c141e'; eye = '#ff2b2b'; }
    if (z.type === 'alpha') {
      var ag = ctx.createRadialGradient(0, -h * 0.5, 4, 0, -h * 0.5, h * 0.9);
      ag.addColorStop(0, 'rgba(255,50,60,.28)'); ag.addColorStop(1, 'rgba(255,50,60,0)');
      ctx.fillStyle = ag; ctx.beginPath(); ctx.arc(0, -h * 0.5, h * 0.9, 0, TAU); ctx.fill();
    }
    var swing = chasing ? Math.sin(ph) : Math.sin(ph) * 0.25;
    var bob = chasing ? Math.abs(Math.sin(ph)) * 2.2 * (h / 50) : Math.sin(ph) * 0.8;
    ctx.translate(0, -bob);
    ctx.lineCap = 'round';
    var legTopY = -h * 0.44;
    ctx.strokeStyle = pants; ctx.lineWidth = h * 0.115;
    ctx.beginPath(); ctx.moveTo(-h * 0.05, legTopY); ctx.lineTo(-h * 0.05 + swing * h * 0.2, -2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(h * 0.05, legTopY); ctx.lineTo(h * 0.05 - swing * h * 0.2, -2); ctx.stroke();
    var tw = (z.type === 'brute' || z.type === 'alpha') ? h * 0.42 : h * 0.26;
    ctx.fillStyle = cloth;
    rr(ctx, -tw / 2 + h * 0.02, -h * 0.82, tw, h * 0.42, h * 0.08); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 1.4; ctx.stroke();
    if (z.type === 'brute' || z.type === 'alpha') {
      ctx.fillStyle = z.type === 'alpha' ? '#552233' : '#5c6376';
      rr(ctx, -tw / 2 - 2, -h * 0.8, tw + 4, h * 0.14, 3); ctx.fill();
      rr(ctx, -tw / 2 + 4, -h * 0.64, tw * 0.55, h * 0.1, 3); ctx.fill();
      ctx.fillStyle = '#c9cfdc';
      ctx.beginPath(); ctx.moveTo(tw / 2 - 2, -h * 0.8); ctx.lineTo(tw / 2 + h * 0.14, -h * 0.86); ctx.lineTo(tw / 2, -h * 0.7); ctx.closePath(); ctx.fill();
      if (z.type === 'alpha') {
        ctx.fillStyle = '#ffcf6a';
        for (var spk = 0; spk < 4; spk++) {
          var sx = -tw / 2 + 4 + spk * (tw - 8) / 3;
          ctx.beginPath(); ctx.moveTo(sx - 3, -h * 0.82); ctx.lineTo(sx, -h * 0.9); ctx.lineTo(sx + 3, -h * 0.82); ctx.closePath(); ctx.fill();
        }
      }
    } else {
      ctx.fillStyle = clothD;
      ctx.beginPath(); ctx.moveTo(-tw / 2 + h * 0.02, -h * 0.42);
      ctx.lineTo(-tw / 2 + h * 0.07, -h * 0.36); ctx.lineTo(-tw / 2 + h * 0.11, -h * 0.42);
      ctx.lineTo(-tw / 2 + h * 0.15, -h * 0.37); ctx.lineTo(-tw / 2 + h * 0.19, -h * 0.42);
      ctx.lineTo(tw / 2 + h * 0.02, -h * 0.42); ctx.closePath(); ctx.fill();
    }
    // arms
    ctx.strokeStyle = (z.type === 'brute' || z.type === 'alpha') ? skin : clothD;
    ctx.lineWidth = h * (z.type === 'brute' || z.type === 'alpha' ? 0.14 : 0.09);
    var armY = -h * 0.74, reach = h * (z.type === 'runner' ? 0.5 : 0.44);
    ctx.beginPath(); ctx.moveTo(tw * 0.3, armY); ctx.quadraticCurveTo(tw * 0.5, armY + h * 0.04 + swing * h * 0.03, reach, armY + h * 0.1 - swing * h * 0.06); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(tw * 0.2, armY + h * 0.05); ctx.quadraticCurveTo(tw * 0.42, armY + h * 0.1, reach * 0.86, armY + h * 0.18 + swing * h * 0.05); ctx.stroke();
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(reach, armY + h * 0.1 - swing * h * 0.06, h * 0.055, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(reach * 0.86, armY + h * 0.18 + swing * h * 0.05, h * 0.05, 0, TAU); ctx.fill();
    // head
    var hx = h * 0.07, hy = -h * 0.92;
    ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(hx, hy, h * 0.145, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = z.type === 'runner' ? '#7a1f1f' : '#2f2a26';
    ctx.beginPath(); ctx.arc(hx - h * 0.03, hy - h * 0.05, h * 0.12, Math.PI * 1.05, Math.PI * 1.85); ctx.fill();
    ctx.fillStyle = eye;
    ctx.beginPath(); ctx.arc(hx + h * 0.045, hy - h * 0.015, h * 0.028, 0, TAU); ctx.arc(hx + h * 0.105, hy - h * 0.02, h * 0.024, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2a1418';
    ctx.beginPath(); ctx.ellipse(hx + h * 0.08, hy + h * 0.065, h * 0.045, h * 0.028, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(160,30,40,.75)';
    ctx.beginPath(); ctx.arc(hx + h * 0.02, hy + h * 0.085, h * 0.022, 0, TAU); ctx.fill();
    if (z.type === 'alpha') {
      ctx.strokeStyle = '#ddd6c4'; ctx.lineWidth = h * 0.028;
      ctx.beginPath(); ctx.moveTo(hx - h * 0.06, hy - h * 0.11); ctx.quadraticCurveTo(hx - h * 0.14, hy - h * 0.24, hx - h * 0.03, hy - h * 0.27); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(hx + h * 0.09, hy - h * 0.12); ctx.quadraticCurveTo(hx + h * 0.18, hy - h * 0.24, hx + h * 0.07, hy - h * 0.28); ctx.stroke();
    }
    if (z.hitFlash > 0) {
      ctx.globalAlpha = Math.min(0.3, z.hitFlash * 2.2);
      ctx.fillStyle = '#ffe6c4';
      rr(ctx, -h * 0.2, -h * 0.96, h * 0.44, h * 0.54, h * 0.12); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    if ((z.type === 'brute' || z.type === 'alpha') && z.hp < z.maxHp) {
      var bw = z.type === 'alpha' ? 70 : 40, bx = x - bw / 2, byy = y - h - 16;
      ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.fillRect(bx - 1, byy - 1, bw + 2, 9);
      ctx.fillStyle = z.type === 'alpha' ? '#ff4d5d' : '#ffb52e';
      ctx.fillRect(bx, byy, bw * clamp(z.hp / z.maxHp, 0, 1), 7);
    }
  }

  function drawZombies(ctx, t, left, right, clingOnly) {
    for (var i = 0; i < S.zombies.length; i++) {
      var z = S.zombies[i];
      if (!z.alive) continue;
      if (!!z.cling !== !!clingOnly) continue;
      var zx = z.cling ? z.clingX : z.x;
      if (zx < left - 120 || zx > right + 120) continue;
      if (z.stun > 0 && !z.cling && z.state === 'stun') { /* still draw */ }
      drawZombie(ctx, z, t);
    }
  }

  /* ── 차량 그리기 ────────────────────────────────────────────────── */
  function windowPoly(ctx, pts, c1, c2) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    var g = ctx.createLinearGradient(0, pts[0][1], 0, pts[2][1]);
    g.addColorStop(0, c1); g.addColorStop(1, c2);
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(6,8,18,.9)'; ctx.lineWidth = 1.8; ctx.lineJoin = 'round'; ctx.stroke();
    // reflection streak
    ctx.save(); ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(pts[0][0] + 4, pts[0][1] + 2); ctx.lineTo(pts[1][0] + 2, pts[1][1] + 10); ctx.stroke();
    ctx.restore();
    ctx.restore();
  }

  function fillPaint(ctx, paintId, pathFn, x0, y0, x1, y1) {
    var pt = PAINTS[paintId] || PAINTS.red;
    ctx.save();
    ctx.beginPath(); pathFn(ctx);
    var g = ctx.createLinearGradient(0, y0, 0, y1);
    if (paintId === 'metal') {
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.28, '#cfd9e6'); g.addColorStop(0.55, '#8d9ab0'); g.addColorStop(0.8, '#c3cfdf'); g.addColorStop(1, '#5c677b');
    } else {
      g.addColorStop(0, pt.light); g.addColorStop(0.4, pt.main); g.addColorStop(1, pt.dark);
    }
    ctx.fillStyle = g; ctx.fill();
    if (paintId === 'camo' || paintId === 'metal') {
      ctx.save(); ctx.clip();
      var w = x1 - x0, h = Math.max(1, y1 - y0);
      if (paintId === 'camo') {
        var cols = ['#2b361b', '#93a761', '#3c4a26', '#1a2210', '#6f7a45'];
        for (var k = 0; k < 16; k++) {
          var px = x0 + hash1(k * 3.7 + 11) * w, py = y0 + hash1(k * 5.1 + 3) * h;
          ctx.fillStyle = cols[k % cols.length];
          ctx.beginPath(); ctx.ellipse(px, py, 8 + hash1(k * 2.3) * 16, 4 + hash1(k * 7.9) * 7, hash1(k) * 3, 0, TAU); ctx.fill();
        }
      } else {
        ctx.fillStyle = 'rgba(255,255,255,.55)';
        ctx.beginPath(); ctx.moveTo(x0 + w * 0.15, y0); ctx.lineTo(x0 + w * 0.32, y0); ctx.lineTo(x0 + w * 0.08, y1); ctx.lineTo(x0 - w * 0.09, y1); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(20,26,44,.28)';
        ctx.beginPath(); ctx.moveTo(x0 + w * 0.62, y0); ctx.lineTo(x0 + w * 0.72, y0); ctx.lineTo(x0 + w * 0.48, y1); ctx.lineTo(x0 + w * 0.38, y1); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
    ctx.lineJoin = 'round'; ctx.lineWidth = 2.2; ctx.strokeStyle = 'rgba(6,8,18,.92)'; ctx.stroke();
    ctx.restore();
  }

  function drawWheel(ctx, x, y, R, ang, rimColor) {
    ctx.save(); ctx.translate(x, y);
    ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fillStyle = '#14151f'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#05060c'; ctx.stroke();
    ctx.save(); ctx.rotate(ang);
    ctx.strokeStyle = '#2c2e3c'; ctx.lineWidth = Math.max(2, R * 0.14);
    for (var i = 0; i < 8; i++) {
      var a = i * TAU / 8;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * 0.84, Math.sin(a) * R * 0.84); ctx.lineTo(Math.cos(a) * R * 0.99, Math.sin(a) * R * 0.99); ctx.stroke();
    }
    var rg = ctx.createRadialGradient(-R * 0.2, -R * 0.2, R * 0.1, 0, 0, R * 0.62);
    rg.addColorStop(0, '#eef3ff'); rg.addColorStop(0.6, rimColor || '#9aa6bd'); rg.addColorStop(1, '#4a5468');
    ctx.beginPath(); ctx.arc(0, 0, R * 0.6, 0, TAU); ctx.fillStyle = rg; ctx.fill();
    ctx.strokeStyle = '#0b0d16'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.strokeStyle = '#2a3145'; ctx.lineWidth = Math.max(2, R * 0.13);
    for (var s = 0; s < 5; s++) {
      var sa = s * TAU / 5;
      ctx.beginPath(); ctx.moveTo(Math.cos(sa) * R * 0.12, Math.sin(sa) * R * 0.12); ctx.lineTo(Math.cos(sa) * R * 0.52, Math.sin(sa) * R * 0.52); ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(0, 0, R * 0.16, 0, TAU); ctx.fillStyle = '#1c2133'; ctx.fill();
    ctx.restore();
    ctx.restore();
  }

  function archAt(ctx, cx, cy, R) {
    ctx.beginPath(); ctx.arc(cx, cy, R + 4, Math.PI * 1.02, Math.PI * 1.98);
    ctx.lineWidth = 5; ctx.strokeStyle = '#0a0c16'; ctx.lineCap = 'round'; ctx.stroke();
  }

  function drawCarBody(ctx, v, paintId, st, t, c) {
    var by = v.axleY + 5, bt = by - v.bodyH, xr = -v.len / 2, xf = v.len / 2, R = v.wheelR;
    var pt = PAINTS[paintId] || PAINTS.red;
    var wc0 = [v.axleY + v.restExt - clamp(c.comp[0], 0, 16), v.axleY + v.restExt - clamp(c.comp[1], 0, 16)];
    var w0x = -v.wb / 2, w1x = v.wb / 2;
    var s = v.shape;

    if (s === 'moto') {
      ctx.strokeStyle = '#2a2e3d'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-14, 8); ctx.lineTo(w0x, wc0[0]); ctx.stroke();
      fillPaint(ctx, paintId, function (g) {
        g.moveTo(w0x - 18, wc0[0] - 2); g.quadraticCurveTo(w0x, wc0[0] - 24, w0x + 18, wc0[0] - 8);
        g.lineTo(w0x + 10, wc0[0] - 2); g.quadraticCurveTo(w0x, wc0[0] - 14, w0x - 12, wc0[0] - 1); g.closePath();
      }, w0x - 18, wc0[0] - 24, w0x + 18, wc0[0]);
      ctx.strokeStyle = '#8f99ad'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-8, 12); ctx.lineTo(-34, 14); ctx.stroke();
      ctx.fillStyle = '#6b7488'; rr(ctx, -54, 9, 22, 8, 3); ctx.fill();
      ctx.fillStyle = '#252a3a'; rr(ctx, -14, -2, 24, 14, 4); ctx.fill();
      ctx.fillStyle = '#4a5268'; rr(ctx, -8, -5, 12, 8, 2); ctx.fill();
      ctx.strokeStyle = '#3a4054'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(-12, 6); ctx.lineTo(2, -8); ctx.lineTo(18, -6); ctx.stroke();
      fillPaint(ctx, paintId, function (g) {
        g.moveTo(-14, -4); g.quadraticCurveTo(-8, -22, 8, -20); g.quadraticCurveTo(20, -18, 20, -6); g.quadraticCurveTo(4, -2, -14, -4); g.closePath();
      }, -14, -22, 20, -2);
      ctx.fillStyle = '#161a26'; rr(ctx, -36, -16, 32, 8, 4); ctx.fill();
      ctx.strokeStyle = '#aab4c8'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(18, -12); ctx.lineTo(w1x, wc0[1]); ctx.stroke();
      fillPaint(ctx, paintId, function (g) {
        g.moveTo(8, wc0[1] - 16); g.quadraticCurveTo(w1x, wc0[1] - R - 9, w1x + 20, wc0[1] - 8);
        g.lineTo(w1x + 12, wc0[1] - 2); g.quadraticCurveTo(w1x, wc0[1] - R + 2, 10, wc0[1] - 8); g.closePath();
      }, 8, wc0[1] - R - 10, w1x + 20, wc0[1]);
      ctx.strokeStyle = '#2a2e3d'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(16, -18); ctx.lineTo(26, -22); ctx.stroke();
      ctx.fillStyle = '#ffe9a0'; ctx.beginPath(); ctx.arc(29, -12, 6.5, 0, TAU); ctx.fill(); ctx.strokeStyle = '#30364a'; ctx.lineWidth = 2; ctx.stroke();
      // rider
      ctx.fillStyle = '#232838'; rr(ctx, -16, -26, 24, 15, 6); ctx.fill();
      ctx.strokeStyle = '#232838'; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-6, -22); ctx.lineTo(4, -8); ctx.lineTo(-2, 8); ctx.stroke();
      fillPaint(ctx, paintId, function (g) { g.moveTo(-14, -24); g.lineTo(-6, -40); g.lineTo(8, -40); g.lineTo(14, -24); g.closePath(); }, -14, -42, 14, -24);
      ctx.strokeStyle = pt.dark; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(8, -38); ctx.lineTo(22, -26); ctx.stroke();
      ctx.fillStyle = '#e9eefc'; ctx.beginPath(); ctx.arc(15, -45, 9.5, 0, TAU); ctx.fill(); ctx.strokeStyle = '#111522'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = pt.main; ctx.beginPath(); ctx.arc(15, -45, 9.5, Math.PI * 1.1, Math.PI * 1.9); ctx.lineTo(15, -45); ctx.fill();
      ctx.fillStyle = '#10141f'; rr(ctx, 18, -48, 8, 5, 2); ctx.fill();
      ctx.fillStyle = '#ff4d5d'; ctx.beginPath(); ctx.arc(-40, -6, 3.4, 0, TAU); ctx.fill();
      return;
    }

    if (s === 'sedan') {
      fillPaint(ctx, paintId, function (g) {
        g.moveTo(-72, by); g.lineTo(-75, 2); g.quadraticCurveTo(-74, -5, -64, -7); g.lineTo(-42, -9);
        g.lineTo(-24, -26); g.lineTo(14, -29); g.quadraticCurveTo(20, -29, 24, -25); g.lineTo(42, -10);
        g.lineTo(68, -7); g.quadraticCurveTo(77, -5, 76, 4); g.lineTo(74, by); g.closePath();
      }, xr, bt - 2, xf, by);
      windowPoly(ctx, [[-39, -11], [-22, -25], [2, -25], [2, -11]], '#a8dcf2', '#254366');
      windowPoly(ctx, [[6, -11], [6, -25], [16, -25], [37, -11]], '#a8dcf2', '#254366');
      ctx.strokeStyle = 'rgba(8,10,20,.65)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(4, -10); ctx.lineTo(4, by - 2); ctx.stroke();
      ctx.fillStyle = '#1a1f2e'; rr(ctx, -2, -5, 9, 3, 1.5); ctx.fill(); rr(ctx, 22, -5, 9, 3, 1.5); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-68, 6); ctx.lineTo(70, 6); ctx.stroke();
      ctx.fillStyle = '#fff3b0'; rr(ctx, 64, -4, 11, 6, 2); ctx.fill();
      ctx.fillStyle = '#ff4455'; rr(ctx, -75, -4, 8, 6, 2); ctx.fill();
      ctx.fillStyle = '#8f99ad'; rr(ctx, 71, 8, 7, 7, 2); ctx.fill(); rr(ctx, -79, 8, 7, 7, 2); ctx.fill();
      ctx.fillStyle = '#20263a'; rr(ctx, 70, -1, 5, 4, 1); ctx.fill();
      ctx.strokeStyle = '#3a4054'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(40, -27); ctx.lineTo(47, -46); ctx.stroke();
      archAt(ctx, w0x, wc0[0], R); archAt(ctx, w1x, wc0[1], R);
      return;
    }

    if (s === 'suv') {
      fillPaint(ctx, paintId, function (g) {
        g.moveTo(-80, by); g.lineTo(-82, 2); g.lineTo(-82, -18); g.lineTo(-76, -28); g.lineTo(-36, -31); g.lineTo(18, -32);
        g.lineTo(24, -30); g.lineTo(44, -10); g.lineTo(74, -8); g.quadraticCurveTo(83, -4, 84, 4); g.lineTo(82, by); g.closePath();
      }, xr, bt - 2, xf, by);
      windowPoly(ctx, [[-70, -18], [-70, -26], [-46, -27], [-46, -18]], '#a8dcf2', '#254366');
      windowPoly(ctx, [[-42, -18], [-42, -27], [-14, -28], [-14, -18]], '#a8dcf2', '#254366');
      windowPoly(ctx, [[-10, -18], [-10, -28], [14, -28], [30, -11], [-10, -11]], '#a8dcf2', '#254366');
      ctx.fillStyle = 'rgba(12,14,22,.82)'; rr(ctx, -80, by - 9, 162, 9, 4); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(-70, by - 8, 6, 2); ctx.fillRect(40, by - 8, 6, 2);
      // roof rails
      ctx.fillStyle = '#1b2132'; rr(ctx, -64, -36, 70, 4, 2); ctx.fill();
      ctx.fillRect(-52, -36, 4, 5); ctx.fillRect(-10, -36, 4, 5); ctx.fillRect(2, -36, 4, 5);
      // roof lights
      ctx.fillStyle = '#1a1f2e'; rr(ctx, 8, -31, 26, 5, 2); ctx.fill();
      ctx.fillStyle = '#ffcf5a'; ctx.fillRect(11, -30, 4, 3); ctx.fillRect(18, -30, 4, 3); ctx.fillRect(25, -30, 4, 3);
      // spare tire
      ctx.fillStyle = '#15161f'; ctx.beginPath(); ctx.arc(-87, -12, 11, 0, TAU); ctx.fill(); ctx.strokeStyle = '#3a4054'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#6b7488'; ctx.beginPath(); ctx.arc(-87, -12, 4.5, 0, TAU); ctx.fill();
      ctx.fillStyle = '#8f99ad'; rr(ctx, 72, by - 5, 14, 6, 2); ctx.fill();
      ctx.fillStyle = '#fff3b0'; rr(ctx, 70, -5, 11, 6, 2); ctx.fill();
      ctx.fillStyle = '#ff4455'; rr(ctx, -82, -4, 8, 7, 2); ctx.fill();
      ctx.strokeStyle = 'rgba(8,10,20,.65)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-12, -10); ctx.lineTo(-12, by - 8); ctx.stroke();
      archAt(ctx, w0x, wc0[0], R); archAt(ctx, w1x, wc0[1], R);
      return;
    }

    if (s === 'muscle') {
      fillPaint(ctx, paintId, function (g) {
        g.moveTo(-86, by); g.lineTo(-88, 2); g.lineTo(-82, -6); g.lineTo(-46, -9); g.lineTo(-16, -25); g.lineTo(8, -25);
        g.lineTo(26, -8); g.lineTo(72, -6); g.lineTo(86, -1); g.lineTo(88, 8); g.lineTo(86, by); g.closePath();
      }, xr, bt - 2, xf, by);
      // racing stripes clipped to body
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-86, by); ctx.lineTo(-88, 2); ctx.lineTo(-82, -6); ctx.lineTo(-46, -9); ctx.lineTo(-16, -25); ctx.lineTo(8, -25);
      ctx.lineTo(26, -8); ctx.lineTo(72, -6); ctx.lineTo(86, -1); ctx.lineTo(88, 8); ctx.lineTo(86, by); ctx.closePath(); ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,.62)'; ctx.fillRect(-88, -9, 176, 3.4); ctx.fillRect(-88, -4.4, 176, 3.4);
      ctx.restore();
      windowPoly(ctx, [[-42, -10], [-16, -24], [-2, -24], [-2, -10]], '#a8dcf2', '#254366');
      windowPoly(ctx, [[2, -10], [2, -24], [10, -24], [24, -9]], '#a8dcf2', '#254366');
      ctx.fillStyle = '#1b2030'; rr(ctx, 40, -12, 24, 7, 3); ctx.fill();
      // spoiler
      ctx.fillStyle = '#171b28'; rr(ctx, -90, -17, 22, 4, 2); ctx.fill();
      ctx.fillRect(-86, -14, 4, 6); ctx.fillRect(-74, -14, 4, 6);
      ctx.fillStyle = '#8f99ad'; rr(ctx, 84, 8, 7, 7, 2); ctx.fill(); rr(ctx, -90, 8, 7, 7, 2); ctx.fill();
      ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(79, -1, 4.5, 0, TAU); ctx.arc(68, -2, 4.5, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ff3d4d'; rr(ctx, -88, -4, 6, 7, 2); ctx.fill();
      ctx.strokeStyle = 'rgba(8,10,20,.6)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(0, by - 2); ctx.stroke();
      archAt(ctx, w0x, wc0[0], R); archAt(ctx, w1x, wc0[1], R);
      return;
    }

    if (s === 'super') {
      fillPaint(ctx, paintId, function (g) {
        g.moveTo(-91, by); g.lineTo(-92, 2); g.lineTo(-78, -4); g.lineTo(-46, -9); g.lineTo(-20, -21); g.lineTo(6, -22);
        g.lineTo(30, -9); g.lineTo(66, -5); g.lineTo(86, 0); g.lineTo(92, 8); g.lineTo(90, by); g.closePath();
      }, xr, bt - 2, xf, by);
      windowPoly(ctx, [[-12, -11], [-17, -20], [2, -21], [22, -10]], '#9fe8ff', '#123a5e');
      ctx.strokeStyle = 'rgba(8,10,20,.6)'; ctx.lineWidth = 1.6;
      for (var sl = 0; sl < 3; sl++) { ctx.beginPath(); ctx.moveTo(-44 + sl * 7, -7); ctx.lineTo(-40 + sl * 7, -3); ctx.stroke(); }
      ctx.fillStyle = '#151925'; ctx.beginPath(); ctx.moveTo(-36, -6); ctx.lineTo(-20, -6); ctx.lineTo(-28, 3); ctx.closePath(); ctx.fill();
      // rear wing
      ctx.fillStyle = '#151925'; rr(ctx, -95, -17, 24, 4, 2); ctx.fill(); ctx.fillRect(-90, -14, 4, 8); ctx.fillRect(-76, -14, 4, 8);
      // splitter + diffuser
      ctx.fillStyle = '#151925'; rr(ctx, 86, by - 2, 18, 4, 2); ctx.fill();
      ctx.fillRect(-91, by - 3, 14, 3);
      ctx.fillStyle = '#c8d2e0'; ctx.beginPath(); ctx.moveTo(72, -1); ctx.lineTo(86, 0); ctx.lineTo(86, 4); ctx.lineTo(72, 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#8de6ff'; ctx.fillRect(74, 0, 12, 2);
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-66, -4); ctx.lineTo(40, -9); ctx.stroke();
      ctx.fillStyle = '#ff3d4d'; rr(ctx, -92, -2, 5, 6, 2); ctx.fill();
      archAt(ctx, w0x, wc0[0], R); archAt(ctx, w1x, wc0[1], R);
      return;
    }

    if (s === 'pickup') {
      fillPaint(ctx, paintId, function (g) {
        g.moveTo(-84, by); g.lineTo(-85, 2); g.lineTo(-85, -10); g.lineTo(-82, -12); g.lineTo(-20, -12);
        g.lineTo(-18, -25); g.lineTo(-12, -27); g.lineTo(16, -28); g.lineTo(22, -26); g.lineTo(30, -10);
        g.lineTo(56, -9); g.lineTo(84, -3); g.lineTo(86, 6); g.lineTo(84, by); g.closePath();
      }, xr, bt - 2, xf, by);
      // bed interior & cargo
      ctx.fillStyle = '#1a1d2a'; rr(ctx, -83, -12, 62, 9, 3); ctx.fill();
      ctx.fillStyle = '#7a5a38'; rr(ctx, -80, -25, 24, 13, 2); ctx.fill(); ctx.strokeStyle = '#3a2814'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = '#c23434'; rr(ctx, -52, -27, 11, 15, 2); ctx.fill(); ctx.fillStyle = '#8f1c24'; ctx.fillRect(-49, -30, 5, 4);
      ctx.fillStyle = '#15161f'; ctx.beginPath(); ctx.arc(-30, -18, 8.5, 0, TAU); ctx.fill(); ctx.strokeStyle = '#3a4054'; ctx.lineWidth = 2; ctx.stroke();
      windowPoly(ctx, [[-14, -12], [-11, -25], [14, -26], [24, -11]], '#a8dcf2', '#254366');
      ctx.strokeStyle = 'rgba(8,10,20,.6)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(2, -11); ctx.lineTo(2, by - 2); ctx.stroke();
      // bull bar
      ctx.strokeStyle = '#8f99ad'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(86, 8); ctx.lineTo(92, 8); ctx.lineTo(92, -8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(88, 0); ctx.lineTo(92, 0); ctx.stroke();
      ctx.fillStyle = '#fff3b0'; rr(ctx, 78, -3, 9, 5, 2); ctx.fill();
      ctx.fillStyle = '#ff4455'; rr(ctx, -85, -3, 6, 7, 2); ctx.fill();
      // roof lights
      ctx.fillStyle = '#1a1f2e'; rr(ctx, 0, -32, 22, 5, 2); ctx.fill();
      ctx.fillStyle = '#ffcf5a'; ctx.fillRect(3, -31, 4, 3); ctx.fillRect(10, -31, 4, 3); ctx.fillRect(17, -31, 4, 3);
      archAt(ctx, w0x, wc0[0], R); archAt(ctx, w1x, wc0[1], R);
      return;
    }

    if (s === 'truck') {
      // cargo box
      fillPaint(ctx, paintId, function (g) { rr(g, xr, bt, 122, by - bt - 4, 5); }, xr, bt, xr + 122, by);
      ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = 2;
      for (var rx2 = xr + 14; rx2 < 6; rx2 += 18) { ctx.beginPath(); ctx.moveTo(rx2, bt + 6); ctx.lineTo(rx2, by - 8); ctx.stroke(); }
      ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fillRect(xr + 4, bt + 4, 114, 3);
      ctx.fillStyle = '#1a1d2a'; ctx.fillRect(xr + 2, by - 8, 118, 4);
      ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(xr + 8, bt + 4); ctx.lineTo(xr + 8, by - 4); ctx.stroke();
      // cab
      fillPaint(ctx, paintId, function (g) {
        g.moveTo(8, by); g.lineTo(8, -28); g.lineTo(14, -33); g.lineTo(86, -33); g.lineTo(98, -28); g.lineTo(108, -8);
        g.lineTo(110, 4); g.lineTo(108, by); g.closePath();
      }, 8, bt, 110, by);
      windowPoly(ctx, [[84, -30], [95, -27], [104, -10], [84, -10]], '#a8dcf2', '#254366');
      windowPoly(ctx, [[44, -29], [80, -29], [82, -11], [44, -11]], '#a8dcf2', '#254366');
      ctx.fillStyle = '#1c2233'; rr(ctx, 99, -6, 11, 13, 2); ctx.fill();
      ctx.fillStyle = '#8f99ad'; ctx.fillRect(100, -3, 9, 2); ctx.fillRect(100, 1, 9, 2); ctx.fillRect(100, 5, 9, 2);
      ctx.fillStyle = '#fff3b0'; rr(ctx, 102, 5, 8, 5, 2); ctx.fill();
      ctx.fillStyle = '#8f99ad'; rr(ctx, 106, 12, 8, 8, 2); ctx.fill();
      // exhaust stack
      ctx.fillStyle = '#aab4c8'; rr(ctx, 10, -66, 6, 36, 2); ctx.fill(); ctx.fillStyle = '#3a4054'; rr(ctx, 9, -68, 8, 5, 2); ctx.fill();
      // fuel tank
      ctx.fillStyle = '#9aa6bd'; rr(ctx, -8, 8, 44, 12, 5); ctx.fill(); ctx.strokeStyle = '#3a4054'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#3a4054'; ctx.fillRect(2, 8, 3, 12); ctx.fillRect(24, 8, 3, 12);
      // roof marker lights
      ctx.fillStyle = '#ffcf5a';
      for (var ml = 0; ml < 5; ml++) ctx.fillRect(18 + ml * 14, -35, 5, 3);
      // mud flaps
      ctx.fillStyle = '#15161f'; ctx.fillRect(-96, 14, 8, 16); ctx.fillRect(52, 14, 8, 14);
      archAt(ctx, w0x, wc0[0], R); archAt(ctx, w1x, wc0[1], R);
      return;
    }

    if (s === 'bigtruck') {
      // container
      fillPaint(ctx, paintId, function (g) { rr(g, xr, bt, 128, 64, 4); }, xr, bt, xr + 128, bt + 64);
      ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = 2.2;
      for (var br = xr + 16; br < -6; br += 20) { ctx.beginPath(); ctx.moveTo(br, bt + 6); ctx.lineTo(br, bt + 58); ctx.stroke(); }
      ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.fillRect(xr + 4, bt + 3, 120, 4);
      ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(xr + 2, bt + 2, 7, 60); ctx.fillRect(xr + 119, bt + 2, 7, 60); ctx.fillRect(xr + 2, bt + 2, 124, 6);
      ctx.fillStyle = 'rgba(255,255,255,.62)'; ctx.font = '900 13px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('DONG-GU', xr + 66, bt + 26);
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.font = '900 9px ' + FONT; ctx.fillText('LOGISTICS', xr + 66, bt + 40);
      ctx.fillStyle = '#1a1d2a'; ctx.fillRect(xr + 2, bt + 58, 124, 5);
      // cab
      fillPaint(ctx, paintId, function (g) {
        g.moveTo(0, by); g.lineTo(0, -36); g.lineTo(8, -48); g.lineTo(70, -50); g.lineTo(96, -48); g.lineTo(112, -30);
        g.lineTo(124, -10); g.lineTo(126, 2); g.lineTo(124, by); g.closePath();
      }, 0, bt + 4, 126, by);
      windowPoly(ctx, [[100, -46], [108, -42], [120, -14], [98, -14]], '#a8dcf2', '#254366');
      windowPoly(ctx, [[52, -44], [90, -44], [94, -16], [52, -16]], '#a8dcf2', '#254366');
      ctx.fillStyle = '#1c2233'; rr(ctx, 114, -10, 12, 20, 2); ctx.fill();
      ctx.fillStyle = '#c9d2e0'; for (var gr = 0; gr < 4; gr++) ctx.fillRect(115, -7 + gr * 5, 10, 2);
      // bull bar spikes
      ctx.strokeStyle = '#8f99ad'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(126, 16); ctx.lineTo(134, 16); ctx.lineTo(134, -12); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(130, 2); ctx.lineTo(134, 2); ctx.stroke();
      ctx.fillStyle = '#c9d2e0';
      for (var sp2 = 0; sp2 < 4; sp2++) { ctx.beginPath(); ctx.moveTo(134, -10 + sp2 * 7); ctx.lineTo(143, -6 + sp2 * 7); ctx.lineTo(134, -3 + sp2 * 7); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = '#fff3b0'; rr(ctx, 117, 6, 9, 6, 2); ctx.fill();
      ctx.fillStyle = '#ff4455'; rr(ctx, 0, 2, 6, 8, 2); ctx.fill();
      // exhaust stack
      ctx.fillStyle = '#aab4c8'; rr(ctx, -6, -84, 7, 46, 2); ctx.fill(); ctx.fillStyle = '#3a4054'; rr(ctx, -7, -87, 9, 5, 2); ctx.fill();
      // fuel tank & steps
      ctx.fillStyle = '#9aa6bd'; rr(ctx, -34, 8, 52, 16, 6); ctx.fill(); ctx.strokeStyle = '#3a4054'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#3a4054'; ctx.fillRect(-22, 8, 3, 16); ctx.fillRect(4, 8, 3, 16);
      ctx.fillStyle = '#1c2233'; ctx.fillRect(60, 12, 26, 5);
      // beacon
      var bc = 0.6 + 0.4 * Math.sin(t * 8);
      ctx.fillStyle = 'rgba(255,170,40,' + bc + ')'; ctx.beginPath(); ctx.arc(44, -55, 5, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,200,90,.25)'; ctx.beginPath(); ctx.arc(44, -55, 13, 0, TAU); ctx.fill();
      // mud flaps
      ctx.fillStyle = '#15161f'; ctx.fillRect(-122, 16, 9, 16); ctx.fillRect(62, 16, 9, 15);
      archAt(ctx, w0x, wc0[0], R); archAt(ctx, w1x, wc0[1], R);
      return;
    }

    if (s === 'jeep') {
      // canvas top
      fillPaint(ctx, paintId, function (g) {
        g.moveTo(-78, -12); g.lineTo(-76, -24); g.lineTo(-28, -26); g.lineTo(12, -27); g.lineTo(14, -12); g.closePath();
      }, -78, -28, 14, -12);
      ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 2;
      for (var rb = -64; rb < 8; rb += 16) { ctx.beginPath(); ctx.moveTo(rb, -25); ctx.lineTo(rb, -13); ctx.stroke(); }
      // lower body
      fillPaint(ctx, paintId, function (g) {
        g.moveTo(-78, by); g.lineTo(-80, 4); g.lineTo(-80, -12); g.lineTo(20, -12); g.lineTo(20, -10); g.lineTo(76, -10);
        g.lineTo(82, -6); g.lineTo(84, 4); g.lineTo(82, by); g.closePath();
      }, xr, -14, xf, by);
      // windshield
      ctx.strokeStyle = '#1b2132'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(14, -12); ctx.lineTo(20, -32); ctx.stroke();
      windowPoly(ctx, [[17, -29], [23, -30], [22, -13], [16, -13]], '#a8dcf2', '#254366');
      // star emblem
      ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(-18, -1, 11, 0, TAU); ctx.fill();
      ctx.fillStyle = pt.dark;
      ctx.beginPath();
      for (var stv = 0; stv < 10; stv++) {
        var ra = stv % 2 ? 4.2 : 9, an = -Math.PI / 2 + stv * Math.PI / 5;
        if (stv === 0) ctx.moveTo(-18 + Math.cos(an) * ra, -1 + Math.sin(an) * ra); else ctx.lineTo(-18 + Math.cos(an) * ra, -1 + Math.sin(an) * ra);
      }
      ctx.closePath(); ctx.fill();
      // bolts
      ctx.fillStyle = 'rgba(255,255,255,.3)';
      ctx.beginPath(); ctx.arc(-72, -8, 1.6, 0, TAU); ctx.arc(2, -8, 1.6, 0, TAU); ctx.arc(60, -7, 1.6, 0, TAU); ctx.fill();
      // jerrycan & spare
      ctx.fillStyle = '#c23434'; rr(ctx, -90, -14, 10, 16, 2); ctx.fill(); ctx.fillStyle = '#8f1c24'; ctx.fillRect(-87, -17, 4, 4);
      ctx.fillStyle = '#15161f'; ctx.beginPath(); ctx.arc(-82, 0, 9, 0, TAU); ctx.fill(); ctx.strokeStyle = '#3a4054'; ctx.lineWidth = 2; ctx.stroke();
      // bumper & tow hook
      ctx.fillStyle = '#8f99ad'; rr(ctx, 84, 6, 8, 7, 2); ctx.fill();
      ctx.fillStyle = '#fff3b0'; rr(ctx, 76, -4, 9, 5, 2); ctx.fill();
      ctx.fillStyle = '#ff4455'; rr(ctx, -80, -4, 6, 6, 2); ctx.fill();
      archAt(ctx, w0x, wc0[0], R); archAt(ctx, w1x, wc0[1], R);
      return;
    }

    if (s === 'apc') {
      fillPaint(ctx, paintId, function (g) {
        g.moveTo(-107, by); g.lineTo(-108, 4); g.lineTo(-100, -8); g.lineTo(-84, -18); g.lineTo(-42, -24); g.lineTo(30, -24);
        g.lineTo(54, -16); g.lineTo(86, -6); g.lineTo(104, 6); g.lineTo(105, 16); g.lineTo(103, by); g.closePath();
      }, xr, bt - 2, xf, by);
      // panel seams & bolts
      ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 1.8;
      [-60, -10, 40].forEach(function (sx) { ctx.beginPath(); ctx.moveTo(sx, -22); ctx.lineTo(sx + 2, by - 2); ctx.stroke(); });
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      for (var bv = 0; bv < 8; bv++) { ctx.beginPath(); ctx.arc(-96 + bv * 24, -14, 1.6, 0, TAU); ctx.fill(); }
      // side skirt
      ctx.fillStyle = 'rgba(10,12,20,.5)'; rr(ctx, -102, 8, 200, 12, 3); ctx.fill();
      // vision slits
      ctx.fillStyle = '#0c1220'; rr(ctx, 60, -8, 16, 5, 2); ctx.fill(); rr(ctx, -24, -8, 18, 5, 2); ctx.fill(); rr(ctx, -82, -8, 12, 5, 2); ctx.fill();
      ctx.fillStyle = 'rgba(120,230,255,.6)'; ctx.fillRect(62, -7, 12, 2); ctx.fillRect(-22, -7, 14, 2);
      // hatch & antennas
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(-10, -23, 16, 4.5, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#3a4258'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-84, -18); ctx.lineTo(-92, -66); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-70, -21); ctx.lineTo(-72, -56); ctx.stroke();
      ctx.fillStyle = '#ff5a5a'; ctx.beginPath(); ctx.arc(-92, -66, 2.2, 0, TAU); ctx.fill();
      // headlights with guards
      ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(92, 0, 4.5, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#1b2132'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(90, -5); ctx.lineTo(90, 5); ctx.moveTo(94, -5); ctx.lineTo(94, 5); ctx.stroke();
      ctx.fillStyle = '#ff4455'; rr(ctx, -108, 0, 5, 7, 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-90, -16); ctx.lineTo(30, -22); ctx.stroke();
      archAt(ctx, w0x, wc0[0], R); archAt(ctx, w1x, wc0[1], R);
      return;
    }

    if (s === 'tank') {
      fillPaint(ctx, paintId, function (g) {
        g.moveTo(-112, 16); g.lineTo(-104, -6); g.lineTo(-60, -20); g.lineTo(34, -22); g.lineTo(70, -14); g.lineTo(100, -2);
        g.lineTo(116, 10); g.lineTo(114, 18); g.lineTo(100, 21); g.lineTo(-104, 21); g.closePath();
      }, xr, -24, xf, 22);
      // armor seams
      ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(-60, -19); ctx.lineTo(-56, 20); ctx.moveTo(20, -21); ctx.lineTo(24, 20); ctx.moveTo(72, -13); ctx.lineTo(76, 20); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.3)';
      for (var tb = 0; tb < 7; tb++) { ctx.beginPath(); ctx.arc(-92 + tb * 28, 15, 1.7, 0, TAU); ctx.fill(); }
      // side skirt plate
      ctx.fillStyle = 'rgba(8,10,18,.42)'; rr(ctx, -102, 6, 196, 12, 3); ctx.fill();
      // headlight
      ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(103, 4, 4.2, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ff4455'; ctx.beginPath(); ctx.arc(-106, 4, 3.5, 0, TAU); ctx.fill();
      // turret
      fillPaint(ctx, paintId, function (g) {
        g.moveTo(-48, -21); g.lineTo(-42, -36); g.lineTo(-12, -40); g.lineTo(16, -38); g.lineTo(30, -29); g.lineTo(32, -21); g.closePath();
      }, -48, -41, 32, -21);
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(-16, -40, 11, 3.4, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#3a4258'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-40, -37); ctx.lineTo(-46, -70); ctx.stroke();
      ctx.fillStyle = '#ff5a5a'; ctx.beginPath(); ctx.arc(-46, -70, 2.2, 0, TAU); ctx.fill();
      // main gun
      ctx.strokeStyle = '#2d3345'; ctx.lineWidth = 8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(28, -30); ctx.lineTo(112, -33); ctx.stroke();
      ctx.fillStyle = '#2d3345'; rr(ctx, 106, -40, 12, 14, 3); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(32, -33); ctx.lineTo(104, -36); ctx.stroke();
      // smoke tubes
      ctx.fillStyle = '#1b2132'; ctx.beginPath(); ctx.arc(20, -34, 3, 0, TAU); ctx.arc(27, -33, 3, 0, TAU); ctx.arc(34, -32, 3, 0, TAU); ctx.fill();
      return;
    }
  }

  function drawTankTrack(ctx, c, v, t) {
    var off = ((c.trackOff || 0) * 26) % 260;
    ctx.save();
    ctx.translate(0, 8);
    ctx.fillStyle = '#141722'; rr(ctx, -126, 0, 252, 48, 23); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#05060b'; ctx.stroke();
    ctx.strokeStyle = '#2c3040'; ctx.lineWidth = 3;
    for (var k = 0; k < 20; k++) {
      var tt = ((k * 13 + off) % 260 + 260) % 260 - 128;
      ctx.beginPath(); ctx.moveTo(tt, 44); ctx.lineTo(tt, 49); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-tt, 0); ctx.lineTo(-tt, 5); ctx.stroke();
    }
    ctx.fillStyle = '#0b0d15'; rr(ctx, -112, 8, 224, 32, 15); ctx.fill();
    for (var w = 0; w < 5; w++) {
      var wx = -84 + w * 42, wy = 29, wr = 13;
      ctx.save(); ctx.translate(wx, wy); ctx.rotate(off * 0.06);
      ctx.beginPath(); ctx.arc(0, 0, wr, 0, TAU); ctx.fillStyle = '#4c566b'; ctx.fill(); ctx.strokeStyle = '#0a0c14'; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = '#22283a'; ctx.lineWidth = 2.5;
      for (var sp = 0; sp < 4; sp++) { var a = sp * TAU / 4; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * wr * 0.7, Math.sin(a) * wr * 0.7); ctx.stroke(); }
      ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, TAU); ctx.fillStyle = '#1a1f2e'; ctx.fill();
      ctx.restore();
    }
    for (var s2 = -1; s2 <= 1; s2 += 2) {
      ctx.save(); ctx.translate(s2 * 108, 22); ctx.rotate(off * 0.09 * s2);
      ctx.beginPath(); ctx.arc(0, 0, 16, 0, TAU); ctx.fillStyle = '#3a4356'; ctx.fill(); ctx.strokeStyle = '#0a0c14'; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = '#1a1f2e'; ctx.lineWidth = 2.5;
      for (var kk = 0; kk < 6; kk++) { var a2 = kk * TAU / 6; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a2) * 11, Math.sin(a2) * 11); ctx.stroke(); }
      ctx.restore();
    }
    ctx.restore();
  }

  function drawWeapon(ctx, st, c, t) {
    var w = st.weapon;
    if (!w) return;
    var v = st.v, m = weaponMount(v);
    ctx.save();
    ctx.translate(m.x, m.y);
    // mount plate
    ctx.fillStyle = '#1c2130'; rr(ctx, -8, -1, 26, 6, 2.5); ctx.fill();
    ctx.strokeStyle = '#05060c'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.rotate(S.turretAng);
    var rec = c.recoil * (w.kind === 'shell' ? 7 : (w.kind === 'missile' ? 4 : 1.8));
    ctx.translate(-rec, 0);
    var tip = 34;
    if (w.id === 'rifle') {
      ctx.fillStyle = '#3a4152'; rr(ctx, -8, -8, 24, 9, 2); ctx.fill(); ctx.strokeStyle = '#0a0c14'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = '#7b8496'; ctx.fillRect(14, -6, 20, 3.2);
      ctx.fillStyle = '#22283a'; rr(ctx, -2, -12, 13, 4.5, 2); ctx.fill();
      ctx.fillStyle = '#2a3145'; ctx.save(); ctx.translate(2, 1); ctx.rotate(0.25); ctx.fillRect(0, 0, 5.5, 10); ctx.restore();
      tip = 35;
    } else if (w.id === 'vulcan') {
      ctx.fillStyle = '#4a563c'; rr(ctx, -12, -3, 15, 13, 2); ctx.fill(); ctx.strokeStyle = '#0a0c14'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = '#3a4152'; rr(ctx, -2, -9, 17, 13, 3); ctx.fill(); ctx.stroke();
      var spin = (c.vulcanSpin || 0);
      for (var b = 0; b < 3; b++) {
        ctx.fillStyle = b === 1 ? '#aab4c8' : '#7b8496';
        ctx.fillRect(15, -7.5 + b * 5, 22, 2.6);
        ctx.fillStyle = 'rgba(20,24,36,.75)';
        for (var stp = 0; stp < 4; stp++) { var sx = 16 + ((stp * 6 + spin * 7) % 20); ctx.fillRect(sx, -7.5 + b * 5, 2, 2.6); }
      }
      ctx.fillStyle = '#2a3145'; rr(ctx, 36, -9, 4, 14, 1.5); ctx.fill();
      tip = 40;
    } else if (w.id === 'flamer') {
      ctx.fillStyle = '#c23434'; rr(ctx, -14, -13, 9, 18, 3); ctx.fill(); ctx.strokeStyle = '#0a0c14'; ctx.lineWidth = 1.3; ctx.stroke();
      ctx.fillStyle = '#e8822a'; rr(ctx, -5, -14, 9, 19, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#8f99ad'; ctx.fillRect(-6, -17, 4, 4); ctx.fillRect(-13, -17, 4, 4);
      ctx.fillStyle = '#7b8496'; rr(ctx, 4, -6, 22, 4.6, 2); ctx.fill();
      ctx.fillStyle = '#3a4152'; ctx.beginPath(); ctx.moveTo(24, -9); ctx.lineTo(34, -11); ctx.lineTo(34, 3); ctx.lineTo(24, 1); ctx.closePath(); ctx.fill(); ctx.stroke();
      // pilot light
      var pf = 0.7 + 0.3 * Math.sin(t * 30);
      ctx.fillStyle = 'rgba(255,170,40,' + pf + ')'; ctx.beginPath(); ctx.arc(35, -4, 3.6, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,240,170,.9)'; ctx.beginPath(); ctx.arc(35, -4, 1.6, 0, TAU); ctx.fill();
      tip = 36;
    } else if (w.id === 'cannon') {
      ctx.fillStyle = '#2c3242'; rr(ctx, -12, -10, 18, 16, 3); ctx.fill(); ctx.strokeStyle = '#05060c'; ctx.lineWidth = 1.5; ctx.stroke();
      var bg = ctx.createLinearGradient(0, -7, 0, 2); bg.addColorStop(0, '#9aa6bd'); bg.addColorStop(0.5, '#6f7a8e'); bg.addColorStop(1, '#3a4254');
      ctx.fillStyle = bg; ctx.fillRect(4, -7, 36, 9);
      ctx.strokeStyle = '#05060c'; ctx.lineWidth = 1.4; ctx.strokeRect(4, -7, 36, 9);
      ctx.fillStyle = '#2c3242'; rr(ctx, 36, -10, 9, 15, 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#0a0c14'; ctx.fillRect(38, -8, 5, 3); ctx.fillRect(38, 1, 5, 3);
      tip = 45;
    } else if (w.id === 'missile') {
      ctx.fillStyle = '#3f4d38'; rr(ctx, -12, -12, 30, 20, 3); ctx.fill(); ctx.strokeStyle = '#0a0c14'; ctx.lineWidth = 1.5; ctx.stroke();
      for (var tube = 0; tube < 2; tube++) {
        var ty = -6.5 + tube * 10;
        ctx.fillStyle = '#1a1f2e'; ctx.beginPath(); ctx.arc(4, ty, 4.4, 0, TAU); ctx.fill();
        ctx.fillStyle = '#d8353f'; ctx.beginPath(); ctx.moveTo(6, ty - 3); ctx.lineTo(20, ty); ctx.lineTo(6, ty + 3); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#0a0c14'; ctx.lineWidth = 1; ctx.stroke();
      }
      ctx.fillStyle = '#2a3145'; ctx.fillRect(-4, 8, 16, 4);
      tip = 26;
    }
    // muzzle flash
    if (c.muzzle > 0.05 && w.kind !== 'flame') {
      var fl = Math.min(1, c.muzzle);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      var fg = ctx.createRadialGradient(tip, -2, 1, tip, -2, 22 * fl);
      fg.addColorStop(0, 'rgba(255,245,190,' + (0.95 * fl) + ')');
      fg.addColorStop(0.45, 'rgba(255,170,50,' + (0.7 * fl) + ')');
      fg.addColorStop(1, 'rgba(255,120,30,0)');
      ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(tip, -2, 22 * fl, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,240,170,' + (0.9 * fl) + ')';
      ctx.beginPath();
      for (var sp2 = 0; sp2 < 8; sp2++) {
        var an = sp2 * Math.PI / 4, rr1 = (sp2 % 2 ? 4 : 15 * fl) + 2;
        var px = tip + Math.cos(an) * rr1, py = -2 + Math.sin(an) * rr1;
        if (sp2 === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawHeadlight(ctx, t) {
    var c = S.car, st = S.stats, v = st.v;
    if (!c || !v) return;
    var wxm = curWeather().headlight || 1;
    var inTunnel = (c.curLayer || 0) === 1;
    if (inTunnel) wxm = Math.max(wxm, 1.45);
    var cosA = Math.cos(c.ang), sinA = Math.sin(c.ang);
    var lx = v.len * 0.44, ly = 16 - v.bodyH * 0.45;
    if (v.shape === 'moto') { lx = 30; ly = -12; }
    var wx = c.x + lx * cosA - ly * sinA, wy = c.y + lx * sinA + ly * cosA;
    var a0 = c.ang - 0.05;
    var len = 220 + 150 * wxm;
    var k = clamp(wxm, 0.4, 1.7);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var g = ctx.createRadialGradient(wx, wy, 6, wx, wy, len);
    g.addColorStop(0, 'rgba(255,240,170,' + (0.34 * k).toFixed(2) + ')');
    g.addColorStop(0.45, 'rgba(255,230,140,' + (0.12 * k).toFixed(2) + ')');
    g.addColorStop(1, 'rgba(255,230,140,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    var a1 = a0 - 0.2, a2 = a0 + 0.3;
    ctx.lineTo(wx + Math.cos(a1) * len, wy + Math.sin(a1) * len);
    ctx.lineTo(wx + Math.cos(a0) * len * 1.04, wy + Math.sin(a0) * len * 1.04 + 16);
    ctx.lineTo(wx + Math.cos(a2) * len, wy + Math.sin(a2) * len);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(255,240,170,' + (0.5 * k).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(wx, wy, 10, 0, TAU); ctx.fill();
    ctx.restore();
  }

  /* ── 3부위 장갑(앞·옆·뒤) 차체 장착 렌더 ────────────────────────── */
  function armorGeom(v) {
    var by = v.axleY + 5, bt = by - v.bodyH, s = v.shape;
    if (s === 'moto') {
      return { small: true, front: { x: 28, top: -36, bot: 6, w: 8 }, side: { x0: -34, x1: 20, y: 2, h: 9 }, rear: { x: -56, top: -20, bot: 13, w: 8 } };
    }
    var L = v.len / 2;
    return {
      small: false,
      front: { x: L + 1, top: bt + v.bodyH * 0.2, bot: by + 4, w: 9 },
      side: { x0: -L * 0.8, x1: L * 0.74, y: by - v.bodyH * 0.34, h: 12 },
      rear: { x: -L - 5, top: bt + v.bodyH * 0.28, bot: by + 4, w: 9 }
    };
  }
  function drawArmorPlate(ctx, x, y, w, h, lvl, dmg, vertical, flash) {
    if (w <= 0 || h <= 0) return;
    var g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, '#eaf1fb'); g.addColorStop(0.45, '#9aa7be'); g.addColorStop(1, '#4c566c');
    ctx.fillStyle = g; rr(ctx, x, y, w, h, 3); ctx.fill();
    ctx.strokeStyle = '#0c101c'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    if (vertical) {
      for (var yy = y + 7; yy < y + h - 4; yy += 11) {
        ctx.beginPath(); ctx.arc(x + 2.8, yy, 1.4, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(x + w - 2.8, yy, 1.4, 0, TAU); ctx.fill();
      }
    } else {
      for (var xx = x + 9; xx < x + w - 6; xx += 18) {
        ctx.beginPath(); ctx.arc(xx, y + 3.2, 1.4, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(xx, y + h - 3.2, 1.4, 0, TAU); ctx.fill();
      }
    }
    if (lvl >= 4) { ctx.fillStyle = 'rgba(255,208,90,.85)'; ctx.fillRect(x + 1, y + h * 0.42, w - 2, 2.4); }
    if (dmg > 0.28) {
      ctx.strokeStyle = 'rgba(10,12,22,.85)'; ctx.lineWidth = 1.7;
      ctx.beginPath(); ctx.moveTo(x + w * 0.28, y + 1); ctx.lineTo(x + w * 0.5, y + h * 0.36); ctx.lineTo(x + w * 0.3, y + h * 0.62); ctx.stroke();
      if (dmg > 0.58) {
        ctx.beginPath(); ctx.moveTo(x + w * 0.72, y + h); ctx.lineTo(x + w * 0.52, y + h * 0.55); ctx.lineTo(x + w * 0.8, y + h * 0.26); ctx.stroke();
        ctx.fillStyle = 'rgba(12,14,24,.3)'; ctx.beginPath(); ctx.ellipse(x + w * 0.5, y + h * 0.78, w * 0.28, h * 0.1, 0.2, 0, TAU); ctx.fill();
      }
    }
    if (flash > 0.05) { ctx.fillStyle = 'rgba(255,255,255,' + (0.5 * flash).toFixed(2) + ')'; rr(ctx, x, y, w, h, 3); ctx.fill(); }
  }
  function drawArmor3(ctx, v, st, t, c) {
    var c3 = c || S.car;
    if (!c3 || !c3.armorDur || !c3.armorLv) return;
    var lv = c3.armorLv, dur = c3.armorDur, mx = c3.armorMax || {}, hit = c3.armorHit || {};
    var geom = armorGeom(v);
    /* 옆 장갑 */
    if (lv.side > 0 && dur.side > 0) {
      var sd = 1 - clamp(dur.side / Math.max(1, mx.side), 0, 1);
      var sh = geom.side.h + (lv.side >= 3 ? 3 : 0);
      var sy = geom.side.y - sh / 2 + 4;
      drawArmorPlate(ctx, geom.side.x0, sy, geom.side.x1 - geom.side.x0, sh, lv.side, sd, false, hit.side || 0);
      if (lv.side >= 3) {
        ctx.fillStyle = '#2a3145';
        for (var xx2 = geom.side.x0 + 14; xx2 < geom.side.x1 - 10; xx2 += 34) ctx.fillRect(xx2, sy - 2.5, 4, 5);
      }
    }
    /* 앞쪽 장갑 (가시 강철 범퍼) */
    if (lv.front > 0 && dur.front > 0) {
      var fd = 1 - clamp(dur.front / Math.max(1, mx.front), 0, 1);
      var fg = geom.front;
      var pw = geom.small ? fg.w : fg.w + 3;
      var fh = fg.bot - fg.top;
      var fx = geom.small ? fg.x : fg.x - 4;
      drawArmorPlate(ctx, fx, fg.top, pw, fh, lv.front, fd, true, hit.front || 0);
      ctx.fillStyle = '#394054';
      ctx.fillRect(fx - 8, fg.top + fh * 0.18, 9, 4);
      ctx.fillRect(fx - 8, fg.bot - fh * 0.24 - 4, 9, 4);
      var spikes = lv.front >= 5 ? 4 : 3;
      var tipX = fx + pw;
      var sl = (geom.small ? 8 : (lv.front >= 5 ? 16 : 10)) + lv.front * (geom.small ? 0.8 : 1.2);
      ctx.fillStyle = '#e2eaf7'; ctx.strokeStyle = '#0c101c'; ctx.lineWidth = 1.4;
      for (var s = 0; s < spikes; s++) {
        var spy = fg.top + 6 + (fh - 12) * (s / Math.max(1, spikes - 1));
        ctx.beginPath(); ctx.moveTo(tipX, spy - 4); ctx.lineTo(tipX + sl, spy); ctx.lineTo(tipX, spy + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      if (lv.front >= 4) { ctx.fillStyle = 'rgba(255,200,80,.9)'; ctx.fillRect(fx + 1, fg.top + 2, 3, fh - 4); }
    }
    /* 뒤쪽 장갑 (리어 가드) */
    if (lv.rear > 0 && dur.rear > 0) {
      var rd = 1 - clamp(dur.rear / Math.max(1, mx.rear), 0, 1);
      var rg = geom.rear;
      var rw = geom.small ? rg.w : rg.w + 3;
      var rh = rg.bot - rg.top;
      var rx = geom.small ? rg.x : rg.x - 2;
      drawArmorPlate(ctx, rx, rg.top, rw, rh, lv.rear, rd, true, hit.rear || 0);
      var rsp = lv.rear >= 3 ? 3 : 2;
      var rtip = rx;
      var rsl = (geom.small ? 6 : 7) + lv.rear * (geom.small ? 0.7 : 1);
      ctx.fillStyle = '#e2eaf7'; ctx.strokeStyle = '#0c101c'; ctx.lineWidth = 1.4;
      for (var s2 = 0; s2 < rsp; s2++) {
        var rpy = rg.top + 6 + (rh - 12) * (s2 / Math.max(1, rsp - 1));
        ctx.beginPath(); ctx.moveTo(rtip, rpy - 4); ctx.lineTo(rtip - rsl, rpy); ctx.lineTo(rtip, rpy + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    }
  }
  /* 차체 긁힘·찌그러짐 (내구도가 닳수록) */
  function drawBodyDamage(ctx, v, st, c) {
    if (S.mode === 'garage' || !c || !st || st.hpMax <= 0) return;
    var bodyDmg = clamp(1 - c.hp / st.hpMax, 0, 1);
    if (bodyDmg <= 0.1) return;
    var by = v.axleY + 5, bt = by - v.bodyH, xr = -v.len / 2;
    var nScr = Math.min(9, Math.floor(bodyDmg * 12));
    ctx.save();
    for (var si = 0; si < nScr; si++) {
      var hx = xr + v.len * (0.16 + 0.66 * hash1(si * 3.1 + 2));
      var hy = bt + v.bodyH * (0.3 + 0.48 * hash1(si * 5.7 + 1));
      ctx.strokeStyle = 'rgba(10,10,18,' + (0.4 + 0.3 * bodyDmg).toFixed(2) + ')';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + 8 + hash1(si + 1) * 6, hy - 5 + hash1(si + 2) * 10); ctx.stroke();
      if (si % 2 === 0) { ctx.fillStyle = 'rgba(12,12,20,.3)'; ctx.beginPath(); ctx.ellipse(hx + 3, hy + 3, 5 + hash1(si + 5) * 4, 3, 0.3, 0, TAU); ctx.fill(); }
    }
    ctx.restore();
  }

  function drawVehicle(ctx, t) {
    var c = S.car, st = S.stats;
    if (!c) return;
    var v = st.v, paintId = save.paint;
    var by = v.axleY + 5, bt = by - v.bodyH, xr = -v.len / 2, xf = v.len / 2, R = v.wheelR;
    // shadow
    var gy = groundAt(c.x);
    var groundBottom = c.y + v.axleY + v.restExt + v.wheelR;
    var airH = clamp(gy - (groundBottom - 2), 0, 420);
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,' + (0.46 * clamp(1 - airH / 340, 0.14, 1)).toFixed(2) + ')';
    ctx.beginPath(); ctx.ellipse(c.x, gy + 4, v.len * 0.52 * clamp(1 - airH / 620, 0.55, 1), 9, 0, 0, TAU); ctx.fill();
    ctx.restore();
    // damage smoke (only in play)
    if (S.mode !== 'garage' && c.hp < st.hpMax * 0.45 && Math.random() < 0.4) {
      spawnSmoke(c.x + (Math.random() - 0.5) * v.len * 0.3, c.y - v.bodyH * 0.6, 14 + (Math.random() - 0.5) * 24, -42 - Math.random() * 40, 7 + Math.random() * 6, 0.7, c.hp < st.hpMax * 0.2 ? 'rgba(70,54,50,' : 'rgba(110,110,125,');
    }
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.ang);
    // boost flame behind
    if (c.boosting) {
      var ey = v.axleY - 2, fl = 0.72 + 0.28 * Math.sin(t * 46);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      var bf = ctx.createLinearGradient(xr + 4, 0, xr - 34, 0);
      bf.addColorStop(0, 'rgba(120,215,255,.9)'); bf.addColorStop(0.5, 'rgba(80,150,255,.55)'); bf.addColorStop(1, 'rgba(80,120,255,0)');
      ctx.fillStyle = bf;
      ctx.beginPath(); ctx.moveTo(xr + 2, ey - 7); ctx.lineTo(xr - 30 * fl, ey); ctx.lineTo(xr + 2, ey + 7); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,244,190,.92)';
      ctx.beginPath(); ctx.moveTo(xr + 2, ey - 4); ctx.lineTo(xr - 16 * fl, ey); ctx.lineTo(xr + 2, ey + 4); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    if (v.shape === 'tank') {
      drawTankTrack(ctx, c, v, t);
    } else {
      for (var i = 0; i < 2; i++) {
        var cxw = i === 0 ? -v.wb / 2 : v.wb / 2;
        var cyw = v.axleY + v.restExt - clamp(c.comp[i], 0, 16);
        ctx.strokeStyle = '#222736'; ctx.lineWidth = 5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(cxw * 0.72, by - 2); ctx.lineTo(cxw, cyw); ctx.stroke();
        if (v.shape === 'suv' || v.shape === 'jeep' || v.shape === 'apc' || v.shape === 'pickup' || v.shape === 'truck' || v.shape === 'bigtruck') {
          ctx.strokeStyle = '#9aa6bd'; ctx.lineWidth = 2.2; ctx.beginPath();
          var sy0 = by - 4, sy1 = cyw - R * 0.55;
          ctx.moveTo(cxw, sy0);
          for (var k = 1; k <= 4; k++) { var yy = sy0 + (sy1 - sy0) * (k / 4); ctx.lineTo(cxw + (k % 2 ? 4 : -4), yy); }
          ctx.stroke();
        }
      }
      if (v.shape === 'apc') {
        var mcy = v.axleY + v.restExt - clamp((c.comp[0] + c.comp[1]) / 2, 0, 16);
        drawWheel(ctx, 0, mcy, R, (c.wheelAng[0] + c.wheelAng[1]) / 2, '#7b8699');
      }
      if (v.shape === 'truck' || v.shape === 'bigtruck') {
        ctx.save(); ctx.globalAlpha = 0.45;
        drawWheel(ctx, -v.wb / 2 - 11, v.axleY + v.restExt - clamp(c.comp[0], 0, 16), R * 0.96, c.wheelAng[0], '#6b7488');
        ctx.restore();
      }
      drawWheel(ctx, -v.wb / 2, v.axleY + v.restExt - clamp(c.comp[0], 0, 16), R, c.wheelAng[0], PAINTS[paintId].rim);
      drawWheel(ctx, v.wb / 2, v.axleY + v.restExt - clamp(c.comp[1], 0, 16), R, c.wheelAng[1], PAINTS[paintId].rim);
    }
    drawCarBody(ctx, v, paintId, st, t, c);
    drawBodyDamage(ctx, v, st, c);
    drawArmor3(ctx, v, st, t, c);
    drawWeapon(ctx, st, c, t);
    // headlight / taillight glows
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var hlx = v.shape === 'moto' ? 30 : v.len * 0.45, hly = v.shape === 'moto' ? -12 : 16 - v.bodyH * 0.45;
    ctx.fillStyle = 'rgba(255,236,160,.55)'; ctx.beginPath(); ctx.arc(hlx, hly, 9, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,60,80,.5)'; ctx.beginPath(); ctx.arc(xr + 4, 2 - v.bodyH * 0.25, 7, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.restore();
  }

  function drawProjectiles(ctx, t) {
    for (var i = 0; i < S.projectiles.length; i++) {
      var p = S.projectiles[i];
      if (p.kind === 'bullet') {
        ctx.save();
        ctx.strokeStyle = '#fff2a8'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
        ctx.shadowColor = 'rgba(255,200,80,.9)'; ctx.shadowBlur = 8;
        ctx.beginPath(); ctx.moveTo(p.x - p.vx * 0.02, p.y - p.vy * 0.02); ctx.lineTo(p.x, p.y); ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'shell') {
        ctx.save();
        ctx.shadowColor = 'rgba(255,150,40,.95)'; ctx.shadowBlur = 12;
        ctx.fillStyle = '#ffb52e'; ctx.beginPath(); ctx.arc(p.x, p.y, 6.5, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(p.x - p.vx * 0.008, p.y - p.vy * 0.008, 3, 0, TAU); ctx.fill();
        ctx.restore();
      } else if (p.kind === 'missile') {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(p.vy, p.vx));
        ctx.fillStyle = '#dfe6f2'; rr(ctx, -10, -3.4, 20, 6.8, 3); ctx.fill();
        ctx.fillStyle = '#d8353f'; ctx.beginPath(); ctx.moveTo(10, -3.4); ctx.lineTo(18, 0); ctx.lineTo(10, 3.4); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#3a4254'; ctx.beginPath(); ctx.moveTo(-10, -3.4); ctx.lineTo(-15, -6); ctx.lineTo(-10, -1); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-10, 3.4); ctx.lineTo(-15, 6); ctx.lineTo(-10, 1); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,190,80,.9)'; ctx.beginPath(); ctx.moveTo(-13, -2.5); ctx.lineTo(-25 - Math.random() * 6, 0); ctx.lineTo(-13, 2.5); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    }
  }

  function drawParticles(ctx, t) {
    var arr = S.particles;
    for (var i = 0; i < arr.length; i++) {
      var p = arr[i];
      var k = clamp(p.life / p.maxLife, 0, 1);
      var age = 1 - k;
      switch (p.type) {
        case 'smoke':
          ctx.fillStyle = (p.color || 'rgba(150,150,170,') + (0.42 * k).toFixed(2) + ')';
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.7 + age * 1.6), 0, TAU); ctx.fill();
          break;
        case 'dust':
          ctx.fillStyle = (p.color || 'rgba(170,150,130,') + (0.5 * k).toFixed(2) + ')';
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.8 + age * 1.1), 0, TAU); ctx.fill();
          break;
        case 'flame':
          var fi = Math.min(3, Math.floor(age * 4));
          ctx.fillStyle = ['rgba(255,246,170,.95)', 'rgba(255,172,42,.92)', 'rgba(244,84,20,.82)', 'rgba(70,44,40,.5)'][fi];
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.55 + age * 1.9), 0, TAU); ctx.fill();
          break;
        case 'spark':
          ctx.strokeStyle = p.color; ctx.lineWidth = p.size; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.025, p.y - p.vy * 0.025); ctx.stroke();
          break;
        case 'blood':
          ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill();
          break;
        case 'casing':
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = '#e8c66a'; ctx.fillRect(-3, -1.6, 6, 3.2); ctx.restore();
          break;
        case 'debris':
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
          ctx.globalAlpha = clamp(p.life * 2.2, 0, 1);
          ctx.fillStyle = p.color; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.strokeStyle = 'rgba(8,10,18,.75)'; ctx.lineWidth = 1; ctx.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.restore();
          break;
        case 'firework':
          ctx.globalAlpha = clamp(k + 0.2, 0, 1);
          ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill();
          ctx.globalAlpha = 1;
          break;
        case 'ring':
          var rr0 = p.r0 * age;
          ctx.save();
          ctx.strokeStyle = p.color; ctx.globalAlpha = clamp(k, 0, 1) * 0.8; ctx.lineWidth = p.size * k + 1;
          ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1, rr0), 0, TAU); ctx.stroke();
          ctx.restore();
          break;
        case 'text':
          ctx.font = '900 ' + p.size + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.globalAlpha = clamp(k * 1.7, 0, 1);
          ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(4,6,18,.9)'; ctx.strokeText(p.text, p.x, p.y);
          ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y);
          ctx.globalAlpha = 1;
          break;
      }
    }
  }

  function drawScreenHud(ctx, t) {
    var c = S.car, st = S.stats;
    if (!c) return;
    /* 지하통로 안: 어둠 + 차 주변만 밝게 */
    if ((c.curLayer || 0) === 1) {
      var sx = c.x - S.cam.x, sy = c.y - S.cam.y;
      var dg = ctx.createRadialGradient(sx, sy, 70, sx, sy, 430);
      dg.addColorStop(0, 'rgba(4,4,12,0)');
      dg.addColorStop(0.45, 'rgba(4,4,12,.34)');
      dg.addColorStop(1, 'rgba(4,4,12,.8)');
      ctx.fillStyle = dg; ctx.fillRect(0, 0, W, H);
    }
    /* 니트로 바 */
    var x = 16, y = 14, w = 200, h = 16;
    ctx.save();
    ctx.fillStyle = 'rgba(6,9,24,.66)'; rr(ctx, x - 2, y - 2, w + 4, h + 4, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(140,200,255,.45)'; ctx.lineWidth = 1.5; ctx.stroke();
    var g = ctx.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, '#1a8cff'); g.addColorStop(0.6, '#62d8ff'); g.addColorStop(1, '#e8fbff');
    ctx.fillStyle = g; rr(ctx, x, y, Math.max(0, w * c.boost), h, 5); ctx.fill();
    if (c.boosting) { ctx.fillStyle = 'rgba(255,255,255,' + (0.22 + 0.18 * Math.sin(t * 30)).toFixed(2) + ')'; rr(ctx, x, y, Math.max(0, w * c.boost), h, 5); ctx.fill(); }
    ctx.fillStyle = '#eaf6ff'; ctx.font = '900 10.5px ' + FONT; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('⚡ NITRO (Space)', x + 8, y + h / 2 + 1);
    /* 탄약 바 */
    if (st && st.weapon && c.ammo != null) {
      var ay = 36, ah = 14;
      ctx.fillStyle = 'rgba(6,9,24,.66)'; rr(ctx, x - 2, ay - 2, w + 4, ah + 4, 7); ctx.fill();
      ctx.strokeStyle = c.ammo <= 0.001 ? 'rgba(255,110,130,.75)' : 'rgba(255,205,120,.5)'; ctx.lineWidth = 1.4; ctx.stroke();
      var af = c.ammoMax > 0 ? clamp(c.ammo / c.ammoMax, 0, 1) : 0;
      if (af > 0) {
        var ag = ctx.createLinearGradient(x, 0, x + w, 0); ag.addColorStop(0, '#ff9f1c'); ag.addColorStop(0.6, '#ffd23d'); ag.addColorStop(1, '#fff3b0');
        ctx.fillStyle = ag; rr(ctx, x, ay, Math.max(0, w * af), ah, 4); ctx.fill();
      } else { ctx.fillStyle = 'rgba(255,90,110,.5)'; rr(ctx, x, ay, w, ah, 4); ctx.fill(); }
      ctx.fillStyle = c.ammo <= 0.001 ? '#ffc2cc' : '#fff6da'; ctx.font = '900 9.5px ' + FONT; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText('🔫 ' + st.weapon.name + '  ' + Math.ceil(Math.max(0, c.ammo)) + '/' + c.ammoMax + (c.ammo <= 0.001 ? ' — 탄약 소진! 직접 돌파!' : ''), x + 7, ay + ah / 2 + 0.6);
    }
    /* 속도 */
    var spd = Math.round(Math.hypot(c.vx, c.vy) * 3.6 / PPM);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(6,9,24,.55)'; rr(ctx, W - 138, 12, 124, 32, 9); ctx.fill();
    ctx.fillStyle = '#ffe27a'; ctx.font = '900 19px ' + FONT; ctx.fillText(spd + ' km/h', W - 22, 29);
    /* DAY 배지 */
    var dayN = S.run ? S.run.day : ((save.day || 0) + 1);
    ctx.fillStyle = 'rgba(6,9,24,.62)'; rr(ctx, W - 138, 48, 124, 22, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,210,90,.5)'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = '#ffe27a'; ctx.font = '900 12px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('📅 DAY ' + dayN + (S.run && S.mode === 'running' ? '' : ' READY'), W - 76, 60);
    /* 알파 좀비 체력바 */
    var boss = null;
    for (var i = 0; i < S.zombies.length; i++) { var z = S.zombies[i]; if (z.alive && z.type === 'alpha' && Math.abs(z.x - c.x) < 760 && (z.layer || 0) === (c.curLayer || 0)) { boss = z; break; } }
    if (boss) {
      var bw = 320, bx = W / 2 - bw / 2, byy = 56;
      ctx.fillStyle = 'rgba(6,9,24,.72)'; rr(ctx, bx - 3, byy - 3, bw + 6, 21, 7); ctx.fill();
      ctx.fillStyle = '#2a0a12'; rr(ctx, bx, byy, bw, 14, 5); ctx.fill();
      var bg = ctx.createLinearGradient(bx, 0, bx + bw, 0); bg.addColorStop(0, '#ff2b3d'); bg.addColorStop(1, '#ff8a5c');
      ctx.fillStyle = bg; rr(ctx, bx, byy, bw * clamp(boss.hp / boss.maxHp, 0, 1), 14, 5); ctx.fill();
      ctx.fillStyle = '#ffe0e6'; ctx.font = '900 11.5px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('☣ 알파 좀비', W / 2, byy + 8);
    }
    /* 피격 비네트 */
    if (c.hurtFlash > 0.05) {
      var vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.72);
      vg.addColorStop(0, 'rgba(255,30,50,0)');
      vg.addColorStop(1, 'rgba(255,30,50,' + (c.hurtFlash * 0.42).toFixed(2) + ')');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    }
    /* 상점 모드(일시정지) 배지 — 캔버스에서도 한눈에 */
    if (S.mode === 'running' && S.shopPaused) {
      var pbw = 392, pbh = 46, pbx = W / 2 - pbw / 2, pby = H - 128;
      ctx.fillStyle = 'rgba(8,10,28,.82)'; rr(ctx, pbx, pby, pbw, pbh, 12); ctx.fill();
      ctx.strokeStyle = '#ffd23d'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = '#ffe27a'; ctx.font = '900 17px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('⏸ 🏪 상점 모드 (일시정지 중) — G: 계속 출발!', W / 2, pby + pbh / 2 + 1);
    }
    ctx.restore();
  }

  /* ── 지하통로(언더패스) 그리기 ─────────────────────────────────── */
  function drawUnderpassSign(ctx, x, gy, t) {
    ctx.save();
    ctx.strokeStyle = '#2a2f44'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x - 34, gy); ctx.lineTo(x - 34, gy - 92); ctx.moveTo(x + 34, gy); ctx.lineTo(x + 34, gy - 92); ctx.stroke();
    var b = Math.sin(t * 3) * 2;
    ctx.fillStyle = '#1a4f8a'; rr(ctx, x - 62, gy - 128 + b, 124, 40, 7); ctx.fill();
    ctx.strokeStyle = '#cfe8ff'; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.fillStyle = '#eaf6ff'; ctx.font = '900 15px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('↘ 지하통로', x, gy - 116 + b);
    ctx.fillStyle = '#9fd8ff'; ctx.font = '900 10px ' + FONT;
    ctx.fillText('UNDERPASS', x, gy - 98 + b);
    ctx.restore();
  }
  function drawOverpassSign(ctx, x, gy, t) {
    ctx.save();
    ctx.strokeStyle = '#2a2f44'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x - 36, gy); ctx.lineTo(x - 36, gy - 96); ctx.moveTo(x + 36, gy); ctx.lineTo(x + 36, gy - 96); ctx.stroke();
    var b = Math.sin(t * 3 + 1) * 2;
    ctx.fillStyle = '#3a2410'; rr(ctx, x - 66, gy - 132 + b, 132, 40, 7); ctx.fill();
    ctx.strokeStyle = '#ffcf3d'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = '#ffd23d'; ctx.font = '900 15px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('⚡ 고가도로 진입', x, gy - 120 + b);
    ctx.fillStyle = '#ffb84a'; ctx.font = '900 10px ' + FONT;
    ctx.fillText('점프대에서 BOOST!', x, gy - 102 + b);
    ctx.restore();
  }
  function drawLaunchPadGlyph(ctx, p, t) {
    /* 런치패드(고가 진입 점프대) 위 화살표·발광 */
    var pulse = 0.55 + 0.45 * Math.sin(t * 7);
    for (var k = 0; k < 3; k++) {
      var xa = p.x0 + (p.x1 - p.x0) * (0.35 + k * 0.2);
      var ta = clamp((xa - p.x0) / (p.x1 - p.x0), 0, 1);
      var ya = p.y0 - p.rise * Math.pow(ta, 1.7);
      ctx.save();
      ctx.globalAlpha = 0.55 + 0.4 * pulse;
      ctx.strokeStyle = k === 2 ? '#8de6ff' : '#ffd23d'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(xa - 8, ya - 17); ctx.lineTo(xa + 4, ya - 27); ctx.lineTo(xa + 14, ya - 15); ctx.stroke();
      ctx.restore();
    }
    var lx = p.x1 + 4, ly = p.y0 - p.rise;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var g = ctx.createRadialGradient(lx - 6, ly - 8, 2, lx - 6, ly - 8, 36);
    g.addColorStop(0, 'rgba(140,230,255,' + (0.5 + 0.3 * pulse).toFixed(2) + ')'); g.addColorStop(1, 'rgba(80,160,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(lx - 6, ly - 8, 36, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#d8f6ff'; ctx.font = '900 12px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('⚡BOOST', lx - 12, ly - 46);
  }

  function drawTunnels(ctx, t, left, right) {
    if (!ST || !ST.blocks) return;
    for (var bi = 0; bi < ST.blocks.length; bi++) {
      var z = ST.blocks[bi];
      if (z.kind !== 'underpass') continue;
      if (z.t1 < left - 100 || z.t0 > right + 100) continue;
      var xa = Math.max(z.t0, left - 120), xb = Math.min(z.tFlatEnd + 40, right + 120);
      var ceilY = z.ceilY, floorY = z.floorY;
      /* 1) 터널 내부(어두운 벽) */
      var ig = ctx.createLinearGradient(0, ceilY, 0, floorY);
      ig.addColorStop(0, '#161022'); ig.addColorStop(0.55, '#0c0916'); ig.addColorStop(1, '#07050d');
      ctx.fillStyle = ig;
      ctx.fillRect(xa, ceilY, xb - xa, floorY - ceilY + 4);
      /* 벽 벽돌/패널 라인 */
      ctx.save();
      ctx.strokeStyle = 'rgba(120,110,160,.12)'; ctx.lineWidth = 1.4;
      for (var bx = Math.floor(xa / 66) * 66; bx < xb; bx += 66) {
        ctx.beginPath(); ctx.moveTo(bx, ceilY + 8); ctx.lineTo(bx + 8, floorY - 6); ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(xa, ceilY + (floorY - ceilY) * 0.52); ctx.lineTo(xb, ceilY + (floorY - ceilY) * 0.52); ctx.stroke();
      /* 파이프 */
      ctx.strokeStyle = 'rgba(150,140,190,.3)'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(xa, ceilY + 15); ctx.lineTo(xb, ceilY + 15); ctx.stroke();
      ctx.strokeStyle = 'rgba(40,32,60,.9)'; ctx.lineWidth = 2;
      for (var px = Math.floor(xa / 90) * 90 + 30; px < xb; px += 90) { ctx.beginPath(); ctx.moveTo(px, ceilY + 9); ctx.lineTo(px, ceilY + 21); ctx.stroke(); }
      ctx.restore();
      /* 2) 위에서 떨어지는 입구(뚫린 구멍) 연결부 */
      var shTop = Math.min(z.lipY, z.farY) - 16;
      var sg = ctx.createLinearGradient(0, shTop, 0, ceilY);
      sg.addColorStop(0, '#1a1228'); sg.addColorStop(1, '#0c0916');
      ctx.fillStyle = sg;
      ctx.fillRect(z.gapX0, shTop, z.gapX1 - z.gapX0, ceilY - shTop + 2);
      /* 떨어진 파편 조각(깨진 상판) */
      ctx.fillStyle = '#3a2f4a';
      ctx.beginPath(); ctx.moveTo(z.gapX0 - 2, shTop + 10); ctx.lineTo(z.gapX0 + 16, shTop + 6); ctx.lineTo(z.gapX0 + 8, shTop + 20); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(z.gapX1 + 2, shTop + 10); ctx.lineTo(z.gapX1 - 16, shTop + 6); ctx.lineTo(z.gapX1 - 8, shTop + 20); ctx.closePath(); ctx.fill();
      /* 3) 터널 천장(슬래브) — 입구 구멍 좌우로 */
      function ceilingSlab(x0, x1) {
        if (x1 <= x0) return;
        ctx.fillStyle = '#2a2238'; ctx.fillRect(x0, ceilY - 15, x1 - x0, 15);
        ctx.fillStyle = 'rgba(190,180,220,.22)'; ctx.fillRect(x0, ceilY - 15, x1 - x0, 2.5);
        ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(x0, ceilY - 3, x1 - x0, 3);
      }
      ceilingSlab(Math.max(z.t0 - 18, xa), Math.min(z.gapX0, xb));
      ceilingSlab(Math.max(z.gapX1, xa), Math.min(z.tFlatEnd + 12, xb));
      /* 4) 입구 아치 포탈 (왼쪽 t0 · 오른쪽 tFlatEnd) */
      function portal(px, dirX, label) {
        ctx.fillStyle = '#2f2740';
        ctx.fillRect(px - 13, ceilY - 18, 26, floorY - ceilY + 18);
        ctx.fillStyle = 'rgba(200,190,230,.25)'; ctx.fillRect(px - 13, ceilY - 18, 4, floorY - ceilY + 18);
        ctx.fillStyle = '#1b1528';
        ctx.beginPath(); ctx.arc(px + dirX * 14, floorY - 78, 14, Math.PI * 0.5, Math.PI * 1.5, dirX > 0); ctx.fill();
        ctx.fillStyle = '#ffe27a'; ctx.font = '900 9px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(label, px, ceilY - 26);
      }
      if (z.t0 > left - 120) portal(z.t0, 1, '지하 입구');
      if (z.tFlatEnd < right + 120) portal(z.tFlatEnd, -1, '지상 출구');
      /* 5) 출구 램프(지상으로 합류하는 경사로) */
      if (z.tFlatEnd < right + 120 && z.t1 > left - 120) {
        var rx0 = Math.max(z.tFlatEnd, left - 60), rx1 = Math.min(z.t1, right + 60);
        ctx.fillStyle = '#0e0a18';
        ctx.beginPath();
        ctx.moveTo(rx0, ceilY - 2); ctx.lineTo(rx1, groundAt(rx1) - 2);
        for (var sx = rx1; sx >= rx0; sx -= 12) ctx.lineTo(sx, layerY(1, sx) + 2);
        ctx.closePath(); ctx.fill();
      }
      /* 6) 터널 바닥 표면선 */
      var fx0 = Math.max(z.t0, left - 40), fx1 = Math.min(z.t1, right + 40);
      ctx.beginPath();
      for (var x2 = fx0; x2 <= fx1 + 0.01; x2 += 10) {
        var yy = layerY(1, Math.min(x2, fx1));
        if (isNaN(yy)) continue;
        if (x2 === fx0) ctx.moveTo(x2, yy); else ctx.lineTo(x2, yy);
      }
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.strokeStyle = '#343a50'; ctx.lineWidth = 11; ctx.stroke();
      ctx.strokeStyle = '#8f9ac0'; ctx.lineWidth = 2.4; ctx.stroke();
      /* 7) 천장 전등 (깜빡임 + 빛줄기) */
      for (var li = 0; li < z.lampXs.length; li++) {
        var lx = z.lampXs[li];
        if (lx < left - 40 || lx > right + 40) continue;
        var fl = Math.abs(Math.sin(t * 2.6 + li * 1.9 + z.x0)) > 0.18 ? 1 : 0.35;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        var lg = ctx.createLinearGradient(0, ceilY, 0, floorY);
        lg.addColorStop(0, 'rgba(255,214,130,' + (0.3 * fl).toFixed(2) + ')');
        lg.addColorStop(1, 'rgba(255,214,130,0)');
        ctx.fillStyle = lg;
        ctx.beginPath(); ctx.moveTo(lx - 8, ceilY + 4); ctx.lineTo(lx + 26, ceilY + 4); ctx.lineTo(lx + 70, floorY); ctx.lineTo(lx - 52, floorY); ctx.closePath(); ctx.fill();
        ctx.restore();
        ctx.fillStyle = '#3a3348'; rr(ctx, lx - 10, ceilY + 1, 36, 6, 3); ctx.fill();
        ctx.fillStyle = 'rgba(255,236,170,' + (0.9 * fl).toFixed(2) + ')'; rr(ctx, lx - 6, ceilY + 5, 28, 3.4, 1.7); ctx.fill();
      }
    }
  }

  /* ── 2층 고가다리(이중다리) 그리기 ──────────────────────────────── */
  function drawOverpasses(ctx, t, left, right) {
    if (!ST || !ST.blocks) return;
    for (var bi = 0; bi < ST.blocks.length; bi++) {
      var z = ST.blocks[bi];
      if (z.kind !== 'overpass') continue;
      var nearRamp = z.rampX1 > left - 200 && z.rampX0 < right + 200;
      var nearDeck = z.x1 > left - 120 && z.x0 < right + 120;
      if (!nearRamp && !nearDeck) continue;
      /* 1) 배경 지지 기둥 (아랫길 뒤쪽) */
      for (var pi = 0; pi < z.pillarXs.length; pi++) {
        var px = z.pillarXs[pi];
        if (px < left - 80 || px > right + 80) continue;
        var gy = groundAt(px);
        var topY = z.deckY + 14;
        ctx.fillStyle = 'rgba(20,16,34,.92)';
        ctx.fillRect(px - 10, topY, 20, gy - topY);
        ctx.fillStyle = 'rgba(120,110,150,.25)'; ctx.fillRect(px - 10, topY, 4, gy - topY);
        ctx.fillStyle = 'rgba(20,16,34,.92)';
        ctx.beginPath(); ctx.moveTo(px - 28, topY); ctx.lineTo(px, topY - 26); ctx.lineTo(px + 28, topY); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,207,61,.5)'; ctx.fillRect(px - 10, gy - 46, 20, 5); ctx.fillRect(px - 10, gy - 34, 20, 5);
      }
      /* 2) 윗길 상판 */
      var xa = Math.max(z.x0, left - 80), xb = Math.min(z.x1, right + 80);
      if (xb > xa) {
        ctx.fillStyle = '#2c2a44'; ctx.fillRect(xa, z.deckY, xb - xa, 16);
        ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(xa, z.deckY + 11, xb - xa, 5);
        /* 노면 */
        ctx.strokeStyle = curWeather().road; ctx.lineWidth = 9;
        ctx.beginPath(); ctx.moveTo(xa, z.deckY); ctx.lineTo(xb, z.deckY); ctx.stroke();
        ctx.strokeStyle = curWeather().roadEdge; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(xa, z.deckY - 1); ctx.lineTo(xb, z.deckY - 1); ctx.stroke();
        if (curWeather().snow) { ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.moveTo(xa, z.deckY - 1); ctx.lineTo(xb, z.deckY - 1); ctx.stroke(); }
        /* 중앙 점선 */
        ctx.save(); ctx.setLineDash([18, 22]); ctx.strokeStyle = 'rgba(255,220,130,.55)'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(Math.max(xa, z.x0 + 40), z.deckY - 3); ctx.lineTo(Math.min(xb, z.x1 - 40), z.deckY - 3); ctx.stroke(); ctx.restore();
        /* 난간 (뒤쪽) */
        ctx.strokeStyle = 'rgba(190,200,230,.5)'; ctx.lineWidth = 2.4;
        var rx0 = Math.max(xa, z.x0);
        ctx.beginPath(); ctx.moveTo(rx0, z.deckY - 22);
        for (var rx = rx0; rx <= xb; rx += 10) ctx.lineTo(rx, z.deckY - 22);
        ctx.stroke();
        for (var rx2 = Math.ceil(rx0 / 78) * 78; rx2 <= xb; rx2 += 78) { ctx.beginPath(); ctx.moveTo(rx2, z.deckY - 22); ctx.lineTo(rx2, z.deckY - 1); ctx.stroke(); }
        /* 윗길 표지: 화살표·코인 배너 */
        if (z.x0 + 40 > left - 60 && z.x0 + 40 < right + 60) {
          ctx.fillStyle = 'rgba(10,14,32,.78)'; rr(ctx, z.x0 + 2, z.deckY - 22, 96, 18, 5); ctx.fill();
          ctx.strokeStyle = '#8de6ff'; ctx.lineWidth = 1.4; ctx.stroke();
          ctx.fillStyle = '#bff3ff'; ctx.font = '900 10px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('윗길 BONUS', z.x0 + 50, z.deckY - 12.5);
        }
      }
      /* 3) 양 끝 부서진 상판 + 철근 */
      if (z.x0 > left - 120 && z.x0 < right + 120) {
        ctx.fillStyle = '#2c2a44';
        ctx.beginPath(); ctx.moveTo(z.x0, z.deckY + 16); ctx.lineTo(z.x0 + 12, z.deckY + 20); ctx.lineTo(z.x0 + 4, z.deckY + 34); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#4a4468'; ctx.lineWidth = 2;
        for (var rb = 0; rb < 3; rb++) { ctx.beginPath(); ctx.moveTo(z.x0 + 4 - rb * 5, z.deckY + 14); ctx.quadraticCurveTo(z.x0 - 8 - rb * 4, z.deckY + 26 + rb * 3, z.x0 - 2 - rb * 5, z.deckY + 36 + rb * 4); ctx.stroke(); }
        ctx.fillStyle = '#ffcf3d'; ctx.font = '900 11px ' + FONT; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText('▲ 윗길', z.x0 + 8, z.deckY - 10);
      }
      if (z.x1 > left - 120 && z.x1 < right + 120) {
        ctx.fillStyle = '#2c2a44';
        ctx.beginPath(); ctx.moveTo(z.x1, z.deckY + 16); ctx.lineTo(z.x1 - 12, z.deckY + 20); ctx.lineTo(z.x1 - 4, z.deckY + 34); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#4a4468'; ctx.lineWidth = 2;
        for (var rb2 = 0; rb2 < 3; rb2++) { ctx.beginPath(); ctx.moveTo(z.x1 - 4 + rb2 * 5, z.deckY + 14); ctx.quadraticCurveTo(z.x1 + 8 + rb2 * 4, z.deckY + 26 + rb2 * 3, z.x1 + 2 + rb2 * 5, z.deckY + 36 + rb2 * 4); ctx.stroke(); }
        ctx.fillStyle = '#ff8a9b'; ctx.font = '900 10px ' + FONT; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        ctx.fillText('끊김 ⚠', z.x1 - 8, z.deckY - 12);
      }
    }
  }

  /* ── 부서지는 장애물 그리기 ─────────────────────────────────────── */
  function drawObstacles(ctx, t, left, right) {
    for (var i = 0; i < S.obstacles.length; i++) {
      var o = S.obstacles[i];
      if (o.broken) continue;
      if (o.x < left - 80 || o.x > right + 80) continue;
      ctx.save();
      ctx.translate(o.x, o.y);
      if (o.wob > 0) ctx.rotate(Math.sin(t * 60) * 0.06 * o.wob);
      var dmg = 1 - clamp(o.hp / o.maxHp, 0, 1);
      if (o.kind === 'crate') {
        ctx.fillStyle = '#8f5f30'; rr(ctx, -24, -42, 48, 42, 4); ctx.fill();
        ctx.strokeStyle = '#3a2410'; ctx.lineWidth = 2.4; ctx.stroke();
        ctx.fillStyle = '#b9834a'; ctx.fillRect(-21, -38, 42, 4);
        ctx.strokeStyle = '#5a3a1c'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-20, -37); ctx.lineTo(20, -5); ctx.moveTo(20, -37); ctx.lineTo(-20, -5); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,225,170,.35)'; ctx.lineWidth = 1.4; ctx.strokeRect(-24, -42, 48, 42);
        ctx.fillStyle = '#ffe27a'; ctx.font = '900 9px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('동구', 0, -21);
        if (dmg > 0.35) { ctx.strokeStyle = '#1c1208'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-8, -42); ctx.lineTo(0, -28); ctx.lineTo(-6, -18); ctx.stroke(); }
      } else if (o.kind === 'wire') {
        ctx.fillStyle = '#3d4254'; ctx.fillRect(-31, -34, 6, 34); ctx.fillRect(25, -34, 6, 34);
        ctx.strokeStyle = '#b9c2d4'; ctx.lineWidth = 2.2;
        for (var c = 0; c < 3; c++) {
          ctx.beginPath();
          for (var xx = -28; xx <= 28; xx += 7) { var yy = -26 + c * 8 + Math.sin(xx * 0.5 + c * 2) * 4; if (xx === -28) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy); }
          ctx.stroke();
        }
        ctx.strokeStyle = '#8a94ac'; ctx.lineWidth = 1.2;
        for (var sxx = -24; sxx <= 24; sxx += 12) { ctx.beginPath(); ctx.moveTo(sxx - 3, -30); ctx.lineTo(sxx + 3, -26); ctx.moveTo(sxx + 3, -30); ctx.lineTo(sxx - 3, -26); ctx.stroke(); }
        ctx.fillStyle = '#ffcf3d'; ctx.fillRect(-33, -38, 66, 5);
        ctx.fillStyle = '#181414';
        for (var k = -32; k < 30; k += 10) { ctx.beginPath(); ctx.moveTo(k, -33); ctx.lineTo(k + 5, -33); ctx.lineTo(k + 9, -38); ctx.lineTo(k + 4, -38); ctx.closePath(); ctx.fill(); }
      } else {
        ctx.fillStyle = '#c9453d'; rr(ctx, -15, -46, 30, 46, 5); ctx.fill();
        ctx.strokeStyle = '#4a0f14'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#e0e4ee'; ctx.fillRect(-15, -34, 30, 5); ctx.fillRect(-15, -15, 30, 5);
        ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(-11, -44, 6, 42);
        ctx.fillStyle = '#ffe27a'; ctx.font = '900 13px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('☣', 0, -24);
        if (dmg > 0.35) { ctx.strokeStyle = '#2a0a0c'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-8, -46); ctx.lineTo(2, -33); ctx.lineTo(-4, -23); ctx.stroke(); }
      }
      ctx.restore();
    }
  }

  /* ── 최고 도달 거리 깃발 마커 ───────────────────────────────────── */
  function drawBestFlag(ctx, t, left, right) {
    if (!ST) return;
    var bestM;
    if (S.run && S.mode !== 'garage') bestM = S.run.prevBestM || 0;
    else bestM = (save.stats[ST.idx] && save.stats[ST.idx].best) || 0;
    if (bestM < 5 || bestM >= ST.goalM) return;
    var fx = START_X + bestM * PPM;
    if (fx < left - 90 || fx > right + 90) return;
    var gy = groundAt(fx);
    ctx.save();
    ctx.strokeStyle = '#d7deee'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(fx, gy); ctx.lineTo(fx, gy - 80); ctx.stroke();
    var wv = Math.sin(t * 6) * 5;
    for (var r = 0; r < 3; r++) for (var c = 0; c < 5; c++) {
      ctx.fillStyle = ((r + c) % 2 === 0) ? '#f4f7ff' : '#1c2238';
      ctx.fillRect(fx + 2 + c * 8, gy - 80 + r * 8 + wv * (c / 5) * 0.5, 8, 8);
    }
    ctx.fillStyle = 'rgba(12,16,34,.8)'; rr(ctx, fx - 48, gy - 114, 96, 22, 6); ctx.fill();
    ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#ffe27a'; ctx.font = '900 11px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('🚩 최고 ' + fmtNum(bestM) + 'm', fx, gy - 103);
    ctx.restore();
  }

  function drawWorld(ctx, t) {
    var cy = S.cam.y, cx = S.cam.x;
    var wxw = curWeather();
    var left = cx - 40, right = cx + W + 40;
    var bottomY = cy + H + 160;
    /* 땅 채우기 */
    var minY = 1e9;
    ctx.beginPath();
    var firstX = Math.floor(left / ST.step) * ST.step;
    ctx.moveTo(firstX, bottomY);
    for (var wx = firstX; wx <= right + ST.step; wx += ST.step) {
      var gy = groundAt(wx);
      if (gy < minY) minY = gy;
      ctx.lineTo(wx, gy);
    }
    ctx.lineTo(right + ST.step, bottomY);
    ctx.closePath();
    var g = ctx.createLinearGradient(0, minY, 0, minY + 580);
    g.addColorStop(0, wxw.ground[0]); g.addColorStop(0.35, wxw.ground[1]); g.addColorStop(1, wxw.ground[2]);
    ctx.fillStyle = g; ctx.fill();
    /* 지표면 선 */
    for (var i = 0; i < ST.parts.length; i++) {
      var p = ST.parts[i];
      if (p.x1 < left || p.x0 > right || p.type === 'gap') continue;
      var xa = Math.max(p.x0, left), xb = Math.min(p.x1, right);
      var road = (p.type === 'flat');
      ctx.beginPath();
      for (var sx = xa; sx <= xb + 0.01; sx += 10) {
        var sy = groundAt(Math.min(sx, xb));
        if (sx === xa) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
      }
      var syE = groundAt(xb);
      if (xb > xa) ctx.lineTo(xb, syE);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.strokeStyle = road ? wxw.road : wxw.dirt; ctx.lineWidth = 11; ctx.stroke();
      ctx.strokeStyle = road ? wxw.roadEdge : wxw.dirtEdge; ctx.lineWidth = 2.4; ctx.stroke();
      if (wxw.snow) { ctx.strokeStyle = 'rgba(255,255,255,.78)'; ctx.lineWidth = 5; ctx.stroke(); }
      if (wxw.wet) {
        ctx.save(); ctx.setLineDash([26, 42]); ctx.strokeStyle = 'rgba(195,228,255,.4)'; ctx.lineWidth = 1.6; ctx.stroke(); ctx.restore();
      }
      if (p.type === 'ramp') {
        ctx.save(); ctx.setLineDash([13, 11]); ctx.strokeStyle = wxw.rampDash; ctx.lineWidth = 4;
        ctx.beginPath();
        for (var sx2 = xa; sx2 <= xb + 0.01; sx2 += 10) {
          var sy2 = groundAt(Math.min(sx2, xb)) - 4;
          if (sx2 === xa) ctx.moveTo(sx2, sy2); else ctx.lineTo(sx2, sy2);
        }
        ctx.stroke(); ctx.restore();
        if (p.opt && p.opt.launch) drawLaunchPadGlyph(ctx, p, t);
      }
    }
    /* 흙 알갱이 */
    for (var qx = Math.floor(left / 60) * 60; qx < right; qx += 60) {
      var h = hash1(qx * 0.013);
      var px = qx + h * 30, py = groundAt(px) + 12 + h * 26;
      if (py > cy + H + 20) continue;
      ctx.fillStyle = wxw.snow ? 'rgba(255,255,255,.14)' : 'rgba(255,255,255,.055)';
      ctx.fillRect(px, py, 5 + h * 8, 2.5 + h * 2.5);
    }
    drawGaps(ctx, t, left, right);
    drawTunnels(ctx, t, left, right);
    drawOverpasses(ctx, t, left, right);
    drawSafeZone(ctx, t, left, right);
    drawSigns(ctx, t, left, right);
    drawDecors(ctx, t, left, right);
    drawBestFlag(ctx, t, left, right);
    drawObstacles(ctx, t, left, right);
    drawPickups(ctx, t, left, right);
    drawZombies(ctx, t, left, right, false);
    drawHeadlight(ctx, t);
    drawVehicle(ctx, t);
    drawZombies(ctx, t, left, right, true);
    drawProjectiles(ctx, t);
    drawParticles(ctx, t);
    /* 전경 어두운 비네트 */
    var fg = ctx.createLinearGradient(0, cy + H - 110, 0, cy + H);
    fg.addColorStop(0, 'rgba(8,6,20,0)'); fg.addColorStop(1, 'rgba(8,6,20,.55)');
    ctx.fillStyle = fg; ctx.fillRect(left, cy + H - 110, W + 80, 130);
  }

  var SNOWFLAKES = (function () {
    var r = makeRng(9182), a = [];
    for (var i = 0; i < 130; i++) a.push({ x: r() * W, y: r() * H, s: 0.9 + r() * 2.4, sp: 55 + r() * 95, ph: r() * TAU, dr: 0.4 + r() * 1.2 });
    return a;
  })();
  var RAINDROPS = (function () {
    var r = makeRng(7719), a = [];
    for (var i = 0; i < 150; i++) a.push({ x: r() * (W + 200), y: r() * H, sp: 760 + r() * 520, len: 14 + r() * 16, a: 0.22 + r() * 0.3 });
    return a;
  })();
  var MOTES = (function () {
    var r = makeRng(5511), a = [];
    for (var i = 0; i < 26; i++) a.push({ x: r() * W, y: r() * H, s: 1 + r() * 2, sp: 10 + r() * 20, ph: r() * TAU });
    return a;
  })();

  /* 화면 공간 날씨 효과: 눈보라 · 빗줄기 · 번개 섬광 · 낮 먼지 */
  function drawWeatherFx(ctx, t) {
    var wx = curWeather();
    if (wx.snowFx) {
      ctx.save();
      for (var i = 0; i < SNOWFLAKES.length; i++) {
        var f = SNOWFLAKES[i];
        var yy = (f.y + t * f.sp) % (H + 20) - 10;
        var xx = ((f.x - t * f.sp * 0.42 - S.cam.x * f.dr * 0.2) % (W + 40) + W + 40) % (W + 40) - 20 + Math.sin(t * 1.6 + f.ph) * 14;
        ctx.fillStyle = 'rgba(255,255,255,' + (0.5 + 0.4 * Math.abs(Math.sin(t * 1.3 + f.ph))).toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(xx, yy, f.s, 0, TAU); ctx.fill();
      }
      var vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.85);
      vg.addColorStop(0, 'rgba(230,240,252,0)'); vg.addColorStop(1, 'rgba(230,240,252,.35)');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
      ctx.restore();
    } else if (wx.rainFx) {
      ctx.save();
      ctx.strokeStyle = 'rgba(185,215,245,.55)'; ctx.lineCap = 'round';
      for (var r = 0; r < RAINDROPS.length; r++) {
        var d = RAINDROPS[r];
        var yy2 = (d.y + t * d.sp) % (H + 40) - 20;
        var xx2 = ((d.x - t * d.sp * 0.28) % (W + 220) + W + 220) % (W + 220) - 100;
        ctx.globalAlpha = d.a;
        ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.moveTo(xx2, yy2); ctx.lineTo(xx2 - d.len * 0.3, yy2 + d.len); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      /* 지면 물튀김 점점 */
      for (var sp = 0; sp < 10; sp++) {
        var sxr = ((sp * 137.5 + t * 240) % W);
        var syr = H * 0.72 + ((sp * 53.1) % (H * 0.2));
        ctx.fillStyle = 'rgba(190,225,255,.22)';
        ctx.beginPath(); ctx.ellipse(sxr, syr, 7, 2, 0, 0, TAU); ctx.fill();
      }
      if (S.lightFlash > 0.02) {
        ctx.fillStyle = 'rgba(222,236,255,' + (S.lightFlash * 0.45).toFixed(2) + ')';
        ctx.fillRect(0, 0, W, H);
      }
      ctx.restore();
    } else if (wx.id === 'day') {
      ctx.save();
      for (var m = 0; m < MOTES.length; m++) {
        var mo = MOTES[m];
        var mx2 = ((mo.x - t * mo.sp - S.cam.x * 0.25) % (W + 40) + W + 40) % (W + 40) - 20;
        var my2 = ((mo.y + Math.sin(t * 0.7 + mo.ph) * 20 - S.cam.y * 0.1) % H + H) % H;
        ctx.fillStyle = 'rgba(255,228,170,.26)';
        ctx.beginPath(); ctx.arc(mx2, my2, mo.s, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
    if (wx.fog) { ctx.fillStyle = wx.fog; ctx.fillRect(0, 0, W, H); }
  }

  function render() {
    if (!els.ctx || !ST || !S.car) return;
    var ctx = els.ctx, t = S.time, cam = S.cam;
    var shx = 0, shy = 0;
    if (cam.shake > 0.15) { shx = (Math.random() * 2 - 1) * cam.shake; shy = (Math.random() * 2 - 1) * cam.shake; }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawSky(ctx, t);
    drawFarCity(ctx, cam.x, t);
    drawMidLayer(ctx, cam.x, t);
    drawNearLayer(ctx, cam.x, t);
    ctx.save();
    ctx.translate(-cam.x + shx, -cam.y + shy);
    drawWorld(ctx, t);
    ctx.restore();
    drawWeatherFx(ctx, t);
    drawScreenHud(ctx, t);
    if (S.mode === 'running' && S.fireFlash > 0.5 && S.stats && S.stats.weapon && S.stats.weapon.kind === 'shell') {
      ctx.fillStyle = 'rgba(255,240,200,' + ((S.fireFlash - 0.5) * 0.12).toFixed(2) + ')';
      ctx.fillRect(0, 0, W, H);
    }
  }

  /* ── 메인 루프 ──────────────────────────────────────────────────── */
  function loop(ts) {
    if (S.destroyed) return;
    if (!S.lastTs) S.lastTs = ts;
    var dt = (ts - S.lastTs) / 1000;
    S.lastTs = ts;
    if (!isFinite(dt) || dt <= 0) dt = 1 / 60;
    if (dt > 0.05) dt = 0.05;
    update(dt);
    render();
    S.rafId = requestAnimationFrame(loop);
  }

  /* ── 테스트용 좀비 생성 (후크 전용) ─────────────────────────────── */
  function makeZombieOne(type, x, layer) {
    var t = ZTYPES[type] || ZTYPES.walker;
    var hp = Math.round(t.hp * (1 + 0.12 * (ST.idx - 1)));
    var ly = layer || 0;
    return {
      id: 9000 + S.zombies.length, type: type, x: x, y: zGy(ly, x), layer: ly, hp: hp, maxHp: hp,
      alive: true, phase: Math.random() * TAU, facing: -1, state: 'idle', cling: false, offX: 0, offY: 0,
      vx: 0, hitCd: 0, stun: 0, burn: 0, hitFlash: 0, wob: Math.random() * TAU, wobSp: 1
    };
  }

  /* ── 이벤트 바인딩 ──────────────────────────────────────────────── */
  function bindEvents() {
    var ac = new AbortController();
    S.ac = ac;
    var sig = { signal: ac.signal };

    window.addEventListener('keydown', function (e) {
      if (!S.mounted) return;
      if (Arcade.isPaused && Arcade.isPaused()) return;
      var c = e.code;
      if (c === 'ArrowRight' || c === 'KeyD') { keys.gas = true; e.preventDefault(); }
      else if (c === 'ArrowLeft' || c === 'KeyA') { keys.brake = true; e.preventDefault(); }
      else if (c === 'Space' || c === 'ShiftLeft' || c === 'ShiftRight') { keys.boost = true; e.preventDefault(); }
      else if (c === 'KeyF') { keys.fire = true; e.preventDefault(); }
      else if (c === 'KeyG' || e.key === 'ㅎ' || e.key === 'g' || e.key === 'G') { if (!e.repeat) toggleShop(); e.preventDefault(); }
    }, sig);
    window.addEventListener('keyup', function (e) {
      var c = e.code;
      if (c === 'ArrowRight' || c === 'KeyD') keys.gas = false;
      else if (c === 'ArrowLeft' || c === 'KeyA') keys.brake = false;
      else if (c === 'Space' || c === 'ShiftLeft' || c === 'ShiftRight') keys.boost = false;
      else if (c === 'KeyF') keys.fire = false;
    }, sig);
    window.addEventListener('blur', function () {
      keys.gas = keys.brake = keys.boost = keys.fire = false;
      touch.gas = touch.brake = touch.boost = touch.fire = false;
      clearDownButtons();
    }, sig);
    /* 첫 클릭/키 입력에 Web Audio 잠금 해제 (엔진·BGM·비명 전용 컨텍스트) */
    window.addEventListener('pointerdown', function () { ZRAudio.unlock(); }, sig);
    window.addEventListener('keydown', function () { ZRAudio.unlock(); }, sig);
    if (els.firebtn) els.firebtn.addEventListener('contextmenu', function (e) { e.preventDefault(); }, sig);

    // 터치/마우스 버튼 (주행 4개 + 🏪 상점)
    Array.prototype.forEach.call(els.touch.querySelectorAll('.zr-tbtn[data-act]'), function (btn) {
      var act = btn.getAttribute('data-act');
      var down = function (e) {
        e.preventDefault();
        touch[act] = true; btn.classList.add('is-down');
        try { if (btn.setPointerCapture && e.pointerId !== undefined) btn.setPointerCapture(e.pointerId); } catch (err) {}
        if (S.mode === 'garage' || S.mode === 'ended') { /* 주행 중이 아니면 무시 */ }
      };
      var up = function () { touch[act] = false; btn.classList.remove('is-down'); };
      btn.addEventListener('pointerdown', down, sig);
      btn.addEventListener('pointerup', up, sig);
      btn.addEventListener('pointercancel', up, sig);
      btn.addEventListener('lostpointercapture', up, sig);
      btn.addEventListener('contextmenu', function (e) { e.preventDefault(); }, sig);
    });

    if (els.shopbtn) {
      els.shopbtn.addEventListener('contextmenu', function (e) { e.preventDefault(); }, sig);
      els.shopbtn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); toggleShop(); }, sig);
    }

    els.startgo.addEventListener('click', function () { startRun(); }, sig);
    els.go.addEventListener('click', function () {
      if (S.mode === 'running') {
        if (S.shopPaused) resumeRun(); else openShop();
        return;
      }
      startRun();
    }, sig);
    if (els.restart) els.restart.addEventListener('click', function () {
      settleRunCoins();
      S.shopPaused = false;
      startRun();
    }, sig);
    els.ragain.addEventListener('click', function () { startRun(); }, sig);
    els.rnext.addEventListener('click', function () { nextStage(); }, sig);
    els.rgarage.addEventListener('click', function () { gotoGarage(); }, sig);

    els.stages.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('.zr-stagebtn') : null;
      if (!btn || btn.disabled) return;
      if (S.mode === 'running') {
        if (!S.shopPaused) { showBanner('주행 중에는 스테이지를 바꿀 수 없어요! (상점에서 정지 중 선택)', 'bad', 1300); return; }
        settleRunCoins();
      }
      var n = Number(btn.getAttribute('data-stage'));
      if (!n || n < 1 || n > STAGES.length || n > save.unlockedStage) return;
      save.stage = n; saveGame(); SND.play('select');
      ST = buildStageData(n); resetIdleCar();
      renderPanel(); updateHud();
    }, sig);

    els.tabs.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('.zr-tab') : null;
      if (!btn) return;
      var tab = btn.getAttribute('data-tab') || 'garage';
      if (tab !== S.activeTab) S.shopView = null;
      if (S.mode === 'running') { openShop(tab); return; }
      S.activeTab = tab;
      SND.play('click');
      renderPanel();
      try { if (els.panel) els.panel.scrollTop = 0; } catch (err) {}
    }, sig);

    els.tabbody.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('[data-action]') : null;
      if (!btn) return;
      var action = btn.getAttribute('data-action');
      var id = btn.getAttribute('data-id') || '';
      if (action) doAction(action, id);
    }, sig);
  }

  function destroy() {
    S.destroyed = true;
    S.mounted = false;
    if (S.rafId) { try { cancelAnimationFrame(S.rafId); } catch (e) {} S.rafId = 0; }
    clearTimeout(S.bannerTimer);
    if (S.ac) { try { S.ac.abort(); } catch (e) {} S.ac = null; }
    keys.gas = keys.brake = keys.boost = keys.fire = false;
    touch.gas = touch.brake = touch.boost = touch.fire = false;
    try { ZRAudio.destroy(); } catch (e) {}
  }

  function mount(root) {
    if (S.mounted) destroy();
    buildDom(root);
    S.mounted = true; S.destroyed = false; S.lastTs = 0; S.time = 0;
    S.activeTab = 'garage'; S.resetArmAt = 0;
    S.shopPaused = false; S.shopView = null;
    save = loadSave();
    ST = buildStageData(save.stage);
    resetIdleCar();
    bindEvents();
    renderPanel();
    updateHud();
    render();
    S.rafId = requestAnimationFrame(loop);
    return { destroy: destroy };
  }

  /* ── 테스트 후크 (운영 빌드에서는 비활성) ───────────────────────── */
  if (TEST_HOOK) {
    window.__zr = {
      snapshot: function () {
        var c = S.car, st = S.stats || getStats();
        var wx = curWeather();
        return {
          mode: S.mode, shopPaused: !!S.shopPaused, activeTab: S.activeTab, shopView: S.shopView ? { kind: S.shopView.kind, id: S.shopView.id } : null,
          panelShopMode: !!(els.panel && els.panel.classList.contains('is-shopmode')), shopBannerShown: !!(els.shopbanner && getComputedStyle(els.shopbanner).display !== 'none'), goText: els.go ? els.go.textContent : '', shopLabel: els.shopLabel ? els.shopLabel.textContent : '',
          stage: save.stage, save: JSON.parse(JSON.stringify(save)),
          car: c ? { x: c.x, y: c.y, vx: c.vx, vy: c.vy, ang: c.ang, av: c.av, fuel: c.fuel, hp: c.hp, boost: c.boost, onGround: c.onGround, airTime: c.airTime, stuckT: c.stuckT, boosting: c.boosting, layer: c.curLayer || 0, ammo: c.ammo, ammoMax: c.ammoMax,
            armorDur: c.armorDur ? Object.assign({}, c.armorDur) : null, armorLv: c.armorLv ? Object.assign({}, c.armorLv) : null, bodyHits: c.bodyHits || 0 } : null,
          stats: { maxSpeed: st.maxSpeed, accel: st.accel, grip: st.grip, hpMax: st.hpMax, fuelMax: st.fuelMax, boostMax: st.boostMax, hitPower: st.hitPower, weapon: st.weapon ? st.weapon.id : null, weaponLvl: st.weaponLvl, weaponAmmo: st.weaponAmmo, armor: st.armor, armorMax: st.armorMax, frontTaken: st.frontTaken, sideTaken: st.sideTaken, rearTaken: st.rearTaken, v: st.v.id, len: st.v.len },
          run: S.run ? Object.assign({}, S.run) : null,
          day: save.day, weather: S.weatherId, weatherName: wx.name, weatherIcon: wx.icon, wxBadge: els.wxn ? els.wxn.textContent : '',
          lightFlash: S.lightFlash, audio: ZRAudio.state(),
          blocks: ST ? ST.blocks.map(function (b) { return Object.assign({}, b); }) : [],
          zSpawns: ST ? ST.zombieSpawns.reduce(function (a, s) { var k = 'l' + (s.layer || 0); a[k] = (a[k] || 0) + 1; return a; }, {}) : null,
          obstacles: S.obstacles.map(function (o) { return { x: o.x, y: o.y, layer: o.layer, kind: o.kind, broken: o.broken, hp: o.hp }; }),
          obstaclesLeft: S.obstacles.filter(function (o) { return !o.broken; }).length,
          bestFlag: ST ? { prevBestM: S.run ? S.run.prevBestM : ((save.stats[ST.idx] && save.stats[ST.idx].best) || 0), x: START_X + ((S.run ? S.run.prevBestM : ((save.stats[ST.idx] && save.stats[ST.idx].best) || 0)) || 0) * PPM } : null,
          resultDay: els.rday ? els.rday.textContent : '',
          fireKey: els.firekey ? els.firekey.textContent : '',
          distM: c ? Math.max(0, Math.floor((c.x - START_X) / PPM)) : 0,
          zombies: {
            total: S.zombies.length, alive: S.zombies.filter(function (z) { return z.alive; }).length,
            active: S.zombies.filter(function (z) { return z.alive && Math.abs(z.x - (c ? c.x : 0)) < 900; }).map(function (z) { return { id: z.id, type: z.type, x: z.x, hp: z.hp, maxHp: z.maxHp, cling: z.cling, state: z.state }; })
          },
          kills: S.run ? S.run.kills : 0, coinsRun: S.run ? S.run.coins : 0, minerals: S.run ? S.run.minerals : 0,
          particles: S.particles.length, projectiles: S.projectiles.length,
          debris: S.particles.filter(function (p) { return p.type === 'debris'; }).length,
          zSpawnList: ST ? ST.zombieSpawns.filter(function (sp) { return sp.layer > 0; }).slice(0, 12) : [],
          goalX: ST ? ST.goalX : 0, goalM: ST ? ST.goalM : 0,
          gaps: ST ? ST.gaps.map(function (g) { return { x0: g.x0, x1: g.x1, waterY: g.waterY, lipY: g.lipY, farY: g.farY, kind: g.kind }; }) : [],
          pickupsLeft: S.pickups.filter(function (p) { return !p.taken; }).length,
          turret: S.turretAng, mount: st.weapon ? weaponMount(st.v) : null,
          titles: { rtitle: els.rtitle ? els.rtitle.textContent : '', resultShown: els.result ? els.result.classList.contains('show') : false, startShown: els.start ? els.start.classList.contains('show') : false }
        };
      },
      simulate: function (seconds, opts) {
        opts = opts || {};
        if (opts.gas !== undefined) keys.gas = !!opts.gas;
        if (opts.brake !== undefined) keys.brake = !!opts.brake;
        if (opts.boost !== undefined) keys.boost = !!opts.boost;
        if (opts.fire !== undefined) keys.fire = !!opts.fire;
        var t = 0, step = 1 / 60, guard = 0;
        while (t < seconds - 1e-9 && guard++ < 20000) {
          var dt = Math.min(step, seconds - t);
          if (opts.autoBoost) {
            var near = null;
            for (var gi = 0; gi < ST.gaps.length; gi++) { var g = ST.gaps[gi]; if (S.car.x > g.x0 - 480 && S.car.x < g.x0 + 30) { near = g; break; } }
            keys.boost = !!near;
          }
          if (opts.brakeAt && S.car.x > opts.brakeAt) keys.brake = true;
          update(dt);
          t += dt;
          if (S.mode !== 'running') break;
        }
        return this.snapshot();
      },
      start: function () { startRun(); return this.snapshot(); },
      openShop: function (tab) { openShop(tab); return this.snapshot(); },
      resume: function () { resumeRun(); return this.snapshot(); },
      finish: function (reason) { finishRun(reason || 'stuck'); return this.snapshot(); },
      grant: function (n) { save.coins += Math.floor(n); saveGame(); renderPanel(); updateHud(); return save.coins; },
      setCoins: function (n) { save.coins = Math.max(0, Math.floor(n)); saveGame(); renderPanel(); return save.coins; },
      teleportM: function (m) {
        var x = START_X + m * PPM;
        var ly = layerY(2, x);
        var y0 = groundAt(x);
        S.car.x = x; S.car.y = y0 - 90; S.car.vx = 0; S.car.vy = 0; S.car.ang = 0; S.car.av = 0; S.car.curLayer = 0; S.car.prevX = x; S.car.wLayer = [0, 0]; S.car.canDeck = false;
        S.cam.x = x - W * 0.30; S.cam.y = S.car.y - H * 0.62;
        return x;
      },
      teleportX: function (x, layer, dy, vx) {
        var ly = layer || 0;
        var gy = layerY(ly, x);
        if (isNaN(gy)) { ly = 0; gy = groundAt(x); }
        S.car.x = x; S.car.y = gy - (dy == null ? 80 : dy); S.car.vx = vx || 0; S.car.vy = 0; S.car.ang = 0; S.car.av = 0; S.car.curLayer = ly; S.car.prevX = x; S.car.wLayer = [ly, ly]; S.car.canDeck = (ly === 2);
        S.cam.x = x - W * 0.30; S.cam.y = S.car.y - H * 0.62;
        return { x: x, y: S.car.y, layer: ly };
      },
      setWeather: function (id) { save.weather = id; saveGame(); S.weatherId = weatherForDay((save.day || 0) + 1, save.stage); if (S.mode === 'garage') { resetIdleCar(); } renderPanel(); updateHud(); return save.weather; },
      setAmmo: function (n) { if (S.car) S.car.ammo = Math.max(0, Number(n) || 0); return S.car ? S.car.ammo : 0; },
      setDay: function (n) { save.day = Math.max(0, Math.floor(Number(n) || 0)); saveGame(); renderPanel(); return save.day; },
      layerY: function (l, x) { var y = layerY(l, x); return isNaN(y) ? null : y; },
      setFuel: function (frac) { S.car.fuel = S.stats.fuelMax * clamp(frac, 0, 1); },
      setHp: function (frac) { S.car.hp = S.stats.hpMax * clamp(frac, 0, 1); },
      setBoost: function (frac) { S.car.boost = clamp(frac, 0, 1); },
      spawnZombie: function (type, dx, hp, layer) { var z = makeZombieOne(type || 'walker', S.car.x + (dx || 300), layer); if (hp) { z.hp = hp; z.maxHp = hp; } S.zombies.push(z); return z.id; },
      killAll: function () { for (var i = 0; i < S.zombies.length; i++) S.zombies[i].alive = false; },
      openTab: function (tab) { S.activeTab = tab === 'tune' ? 'parts' : tab; S.shopView = null; renderPanel(); },
      setLoadout: function (o) {
        o = o || {};
        if (o.owned) save.owned = o.owned.slice();
        if (o.car) { save.car = o.car; if (save.owned.indexOf(o.car) < 0) save.owned.push(o.car); }
        if (o.parts) Object.assign(save.parts, o.parts);
        if (o.armorParts) { if (!save.armorParts) save.armorParts = { front: 0, side: 0, rear: 0 }; Object.assign(save.armorParts, o.armorParts); }
        if (o.weather !== undefined) save.weather = o.weather;
        if (o.day !== undefined) save.day = o.day;
        if (o.weapon !== undefined) {
          save.weapon = o.weapon;
          if (o.weapon) { save.weapons[o.weapon].owned = true; save.weapons[o.weapon].lvl = save.weapons[o.weapon].lvl || 1; }
        }
        if (o.weaponLvl && save.weapon) save.weapons[save.weapon].lvl = o.weaponLvl;
        if (o.stage) { save.stage = o.stage; save.unlockedStage = Math.max(save.unlockedStage, o.stage); }
        if (o.paint) save.paint = o.paint;
        if (o.autoFire !== undefined) save.autoFire = !!o.autoFire;
        saveGame(); ST = buildStageData(save.stage); resetIdleCar(); renderPanel(); updateHud();
        return JSON.parse(JSON.stringify(save));
      },
      refreshStage: function () { ST = buildStageData(save.stage); resetIdleCar(); renderPanel(); updateHud(); },
      step: function (dt) { update(dt || 1 / 60); return this.snapshot(); },
      render: function () { render(); },
      getS: function () { return S; },
      groundAt: function (x) { return groundAt(x); }
    };
  }

  /* ══ 사운드 풀세트: 실시간 엔진 · BGM · 좀비 비명 (DGSound 음소거/볼륨 연동) ══ */
  var ZRAudio = (function () {
    var ctx = null, master = null, engine = null, bgmGain = null, failed = false;
    var bgmTimer = 0, bgmStep = 0, bgmNext = 0, bgmWant = false;
    var st = { screams: 0, armorBreak: 0, boost: 0, crates: 0, records: 0, lastScream: 0, voices: 0, engineOn: false, bgmOn: false, targetGain: 0, muted: false };
    function cfg() { try { return (window.DGSound && window.DGSound.getSettings) ? window.DGSound.getSettings() : { mute: false, vol: 0.7 }; } catch (e) { return { mute: false, vol: 0.7 }; } }
    function volFactor() { var c = cfg(); if (c.mute || c.vol <= 0) return 0; return Math.pow(c.vol, 1.5) * 0.9; }
    function ensure() {
      if (ctx) { if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} } return ctx; }
      if (failed) return null;
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) { failed = true; return null; }
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = volFactor() * 0.62;
        master.connect(ctx.destination);
        bgmGain = ctx.createGain();
        bgmGain.gain.value = 0.11;
        bgmGain.connect(master);
      } catch (e) { failed = true; ctx = null; master = null; }
      return ctx;
    }
    function unlock() { ensure(); if (ctx && ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} } }

    /* 실시간 엔진음: RPM에 따라 피치가 오르내리는 "부르르릉~" */
    function buildEngine() {
      if (engine || !ensure()) return engine;
      try {
        var t = ctx.currentTime;
        var o1 = ctx.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 55;
        var o2 = ctx.createOscillator(); o2.type = 'square'; o2.frequency.value = 27.5;
        var o3 = ctx.createOscillator(); o3.type = 'sawtooth'; o3.frequency.value = 82.5;
        var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 3.2;
        var g = ctx.createGain(); g.gain.value = 0.0001;
        o1.connect(lp); o2.connect(lp); o3.connect(lp); lp.connect(g); g.connect(master);
        var nb = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 1.2), ctx.sampleRate);
        var d = nb.getChannelData(0);
        for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.7;
        var ns = ctx.createBufferSource(); ns.buffer = nb; ns.loop = true;
        var nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 95; nf.Q.value = 0.8;
        var ng = ctx.createGain(); ng.gain.value = 0.0001;
        ns.connect(nf); nf.connect(ng); ng.connect(master);
        o1.start(t); o2.start(t); o3.start(t); ns.start(t);
        engine = { o1: o1, o2: o2, o3: o3, lp: lp, g: g, ng: ng, nf: nf, rpm: 0.2, on: false };
      } catch (e) { engine = null; }
      return engine;
    }

    /* BGM: 138 BPM 16분음표 스텝 시퀀서 (2마디 32스텝 루프 · 신스/락 비트) */
    var BPM = 138, STEP = 60 / BPM / 4, PAT_LEN = 32;
    var BASS = [40, 0, 40, 0, 43, 0, 45, 0, 40, 0, 40, 0, 47, 0, 45, 43, 36, 0, 36, 0, 40, 0, 43, 0, 45, 0, 45, 0, 47, 0, 50, 0];
    var LEAD = [64, 0, 67, 0, 71, 0, 67, 0, 69, 0, 72, 0, 76, 0, 72, 0, 62, 0, 66, 0, 69, 0, 66, 0, 71, 0, 74, 0, 79, 0, 76, 0];
    function midiHz(n) { return 440 * Math.pow(2, (n - 69) / 12); }
    function bgmNote(freq, t, dur, type, vol, slide) {
      try {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type; o.frequency.setValueAtTime(freq, t);
        if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(bgmGain);
        o.start(t); o.stop(t + dur + 0.03);
      } catch (e) {}
    }
    function bgmNoise(t, dur, freq, type, vol) {
      try {
        var len = Math.max(1, Math.floor(ctx.sampleRate * dur));
        var buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
        for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
        var src = ctx.createBufferSource(); src.buffer = buf;
        var f = ctx.createBiquadFilter(); f.type = type || 'highpass'; f.frequency.value = freq || 1200;
        var g = ctx.createGain(); g.gain.value = vol;
        src.connect(f); f.connect(g); g.connect(bgmGain);
        src.start(t); src.stop(t + dur + 0.01);
      } catch (e) {}
    }
    function scheduleStep(step, t) {
      var s = step % PAT_LEN;
      if (s % 4 === 0 || s === 10 || s === 22) bgmNote(130, t, 0.14, 'sine', 0.55, 42);
      if (s === 4 || s === 12 || s === 20 || s === 28) bgmNoise(t, 0.13, 1600, 'bandpass', 0.3);
      if (s % 2 === 1) bgmNoise(t, 0.045, 6500, 'highpass', 0.14);
      var bn = BASS[s];
      if (bn) bgmNote(midiHz(bn), t, 0.17, 'sawtooth', 0.22);
      var ln = LEAD[s];
      if (ln) bgmNote(midiHz(ln), t, 0.1, 'square', 0.065);
      if (s === 0) bgmNote(midiHz(52), t, 0.5, 'triangle', 0.12);
    }
    function bgmTick() {
      if (!ctx || !bgmWant || !bgmGain || !master) return;
      if (volFactor() <= 0) return;
      try {
        var now = ctx.currentTime;
        if (bgmNext < now - 0.3) bgmNext = now + 0.05;
        var guard = 0;
        while (bgmNext < now + 0.14 && guard++ < 8) {
          scheduleStep(bgmStep, Math.max(now + 0.01, bgmNext));
          bgmStep++; bgmNext += STEP;
        }
        st.bgmOn = true;
      } catch (e) {}
    }
    function startBgmTimer() { if (!bgmTimer) bgmTimer = setInterval(bgmTick, 40); }
    function stopBgmTimer() { if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = 0; } bgmWant = false; st.bgmOn = false; bgmNext = 0; }

    /* 좀비 비명 "으악!/크억!" — 피치 드롭 + 포먼트 밴드패스 */
    function scream(kind) {
      if (!ensure() || !master) return;
      var now = (window.performance && performance.now) ? performance.now() : Date.now();
      if (now - st.lastScream < 65) return;
      if (st.voices >= 4) return;
      st.lastScream = now;
      var t = ctx.currentTime, dur = 0.3 + Math.random() * 0.16;
      var pitch = (kind === 'brute' || kind === 'alpha') ? 0.6 : (kind === 'runner' ? 1.2 : 0.92 + Math.random() * 0.18);
      var f0 = (430 + Math.random() * 190) * pitch;
      st.screams++; st.voices++;
      window.setTimeout(function () { st.voices = Math.max(0, st.voices - 1); }, dur * 1000 + 50);
      try {
        var o = ctx.createOscillator(); o.type = 'sawtooth';
        o.frequency.setValueAtTime(f0, t);
        o.frequency.exponentialRampToValueAtTime(f0 * 0.58, t + dur * 0.3);
        o.frequency.exponentialRampToValueAtTime(f0 * 0.3, t + dur);
        var f1 = ctx.createBiquadFilter(); f1.type = 'bandpass'; f1.Q.value = 5;
        f1.frequency.setValueAtTime(720 * pitch, t);
        f1.frequency.exponentialRampToValueAtTime(1500 * pitch, t + 0.09);
        f1.frequency.exponentialRampToValueAtTime(520 * pitch, t + dur);
        var f2 = ctx.createBiquadFilter(); f2.type = 'bandpass'; f2.Q.value = 7;
        f2.frequency.setValueAtTime(1280 * pitch, t);
        f2.frequency.exponentialRampToValueAtTime(2400 * pitch, t + 0.07);
        f2.frequency.exponentialRampToValueAtTime(780 * pitch, t + dur);
        var g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.32, t + 0.028);
        g.gain.exponentialRampToValueAtTime(0.2, t + dur * 0.62);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(f1); o.connect(f2); f1.connect(g); f2.connect(g); g.connect(master);
        o.start(t); o.stop(t + dur + 0.04);
        var len = Math.max(1, Math.floor(ctx.sampleRate * 0.14));
        var buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
        for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
        var ns = ctx.createBufferSource(); ns.buffer = buf;
        var nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.Q.value = 1.4;
        nf.frequency.setValueAtTime(2100 * pitch, t);
        nf.frequency.exponentialRampToValueAtTime(600 * pitch, t + 0.14);
        var ng = ctx.createGain(); ng.gain.setValueAtTime(0.16, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
        ns.connect(nf); nf.connect(ng); ng.connect(master);
        ns.start(t); ns.stop(t + 0.16);
      } catch (e) {}
    }
    function noiseBurst(dur, freq, f2, type, q, vol) {
      if (!ensure() || !master) return;
      try {
        var t = ctx.currentTime;
        var len = Math.max(1, Math.floor(ctx.sampleRate * dur));
        var buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
        for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.5);
        var ns = ctx.createBufferSource(); ns.buffer = buf;
        var f = ctx.createBiquadFilter(); f.type = type || 'bandpass'; f.Q.value = q || 1.5;
        f.frequency.setValueAtTime(freq, t);
        if (f2) f.frequency.exponentialRampToValueAtTime(f2, t + dur);
        var g = ctx.createGain(); g.gain.value = vol;
        ns.connect(f); f.connect(g); g.connect(master);
        ns.start(t); ns.stop(t + dur + 0.02);
      } catch (e) {}
    }
    function armorBreak() {
      if (!ensure() || !master) return;
      st.armorBreak++;
      try {
        var t = ctx.currentTime;
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'triangle'; o.frequency.setValueAtTime(420 + Math.random() * 80, t);
        o.frequency.exponentialRampToValueAtTime(68, t + 0.3);
        g.gain.setValueAtTime(0.42, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
        o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.34);
        noiseBurst(0.22, 1800, null, 'highpass', 0.7, 0.4);
      } catch (e) {}
    }
    function play(name, arg) {
      if (name === 'scream') return scream(arg);
      if (name === 'armorBreak') return armorBreak();
      if (name === 'boost') { st.boost++; noiseBurst(0.3, 500, 2600, 'bandpass', 1.2, 0.26); return; }
      if (name === 'crate') { st.crates++; noiseBurst(0.14, 780, null, 'bandpass', 2, 0.4); return; }
      if (name === 'crashMetal') {
        st.crates++;
        if (!ensure() || !master) return;
        try {
          var t = ctx.currentTime;
          var o = ctx.createOscillator(), g = ctx.createGain();
          o.type = 'square'; o.frequency.setValueAtTime(880, t);
          o.frequency.exponentialRampToValueAtTime(240, t + 0.18);
          g.gain.setValueAtTime(0.22, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
          o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.22);
        } catch (e) {}
        return;
      }
      if (name === 'record') { st.records++; return; }
    }
    function startRun() { unlock(); st.engineOn = true; }
    function stopRun() { st.engineOn = false; }
    function tick(dt) {
      var vf = volFactor();
      st.muted = vf <= 0;
      st.targetGain = vf * 0.62;
      if (master && ctx) {
        try { master.gain.setTargetAtTime(st.targetGain, ctx.currentTime, 0.03); } catch (e) { try { master.gain.value = st.targetGain; } catch (e2) {} }
      }
      if (!S.mounted || S.destroyed) {
        if (engine && engine.on && ctx) { try { engine.g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.03); engine.ng.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.03); } catch (e) {} engine.on = false; }
        st.engineOn = false;
        if (bgmWant || bgmTimer) stopBgmTimer();
        return;
      }
      var c = S.car, stat = S.stats;
      var active = S.mode === 'running' && !S.shopPaused && !(Arcade.isPaused && Arcade.isPaused()) && c && stat;
      var eng = buildEngine();
      if (eng) {
        try {
          var t = ctx.currentTime;
          if (active) {
            var spd = Math.abs(c.vx), gas = inputOn('gas') || c.boosting;
            var frac = clamp(spd / Math.max(200, stat.maxSpeed), 0, 1.35);
            var rpm = 0.18 + frac * 0.72 + (gas ? 0.14 : 0) + (c.boosting ? 0.1 : 0);
            eng.rpm += (rpm - eng.rpm) * Math.min(1, dt * 7);
            var baseF = 42 + eng.rpm * 118;
            var wob = Math.sin(t * 31) * 2.4 + Math.sin(t * 17.3) * 1.5;
            eng.o1.frequency.setTargetAtTime(baseF + wob, t, 0.028);
            eng.o2.frequency.setTargetAtTime((baseF + wob) * 0.5, t, 0.028);
            eng.o3.frequency.setTargetAtTime((baseF + wob) * 1.5, t, 0.028);
            eng.lp.frequency.setTargetAtTime(320 + eng.rpm * 720 + (gas ? 180 : 0), t, 0.05);
            eng.g.gain.setTargetAtTime(0.04 + eng.rpm * 0.085 + (gas ? 0.025 : 0), t, 0.06);
            eng.ng.gain.setTargetAtTime(0.012 + eng.rpm * 0.035, t, 0.08);
            eng.on = true; st.engineOn = true;
          } else if (eng.on) {
            eng.g.gain.setTargetAtTime(0.0001, t, 0.045);
            eng.ng.gain.setTargetAtTime(0.0001, t, 0.045);
            eng.on = false; st.engineOn = false;
          } else st.engineOn = false;
        } catch (e) {}
      }
      var wantBgm = active && save.bgm !== false && vf > 0;
      if (wantBgm) { bgmWant = true; startBgmTimer(); st.bgmOn = true; }
      else if (bgmWant || bgmTimer) stopBgmTimer();
    }
    function destroy() {
      stopBgmTimer();
      st.engineOn = false; st.bgmOn = false;
      if (engine) { try { engine.o1.stop(); engine.o2.stop(); engine.o3.stop(); } catch (e) {} }
      engine = null;
      if (ctx) { try { ctx.close(); } catch (e) {} }
      ctx = null; master = null; bgmGain = null;
    }
    return {
      unlock: unlock, play: play, startRun: startRun, stopRun: stopRun, tick: tick, destroy: destroy,
      state: function () {
        return { engineOn: st.engineOn, bgmOn: st.bgmOn, screams: st.screams, armorBreak: st.armorBreak, boost: st.boost, crates: st.crates, records: st.records, unlocked: !!ctx, ctxState: ctx ? ctx.state : 'none', masterGain: master ? master.gain.value : 0, targetGain: st.targetGain, muted: st.muted, failed: failed };
      }
    };
  })();

  /* ── 등록 ──────────────────────────────────────────────────────── */
  Arcade.register({
    id: 'zombieroad',
    title: '동구 좀비 로드',
    emoji: '🧟',
    theme: 'zombieroad',
    tags: ['좀비', '차량', '생존'],
    desc: '오토바이부터 탱크까지 11종 차량을 업그레이드해 좀비 군단을 돌파! 차고에서 엔진·바퀴·부스터·장갑·도색과 무기 5종(소총·발칸·화염방사기·대포·미사일)을 튜닝하고 산·물·계곡을 뛰어넘어 안전지대까지 질주하세요.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return (v && v > 0) ? (Arcade.fmtNumber(Math.round(v)) + 'm') : '-'; },
    controls: '→/D 가속 · ←/A 브레이크·공중자세 · Space 부스트 점프 · F 사격 · G 상점 · Esc 일시정지',
    mount: function (root) { return mount(root); }
  });
})();
