/* 동구 아케이드 — 게임 29: 🧟 동구 좀비 로드 (차고 업그레이드 · 11종 차량 · 무기 5종 · 좀비 돌파) */
/* zr16 (2026-12-24): 차종별 맞춤 장갑 — 경차/승용·스포츠/SUV·픽업·지프/트럭·버스·화물/장갑차·탱크 5클래스 18차종의 윤곽을 따라
   전면·측면·후면·차체 철갑 모양이 달라진다 (zr15 미리보기·배지는 유지) */
/* zr17 (2026-12-25): 피해 입은 브루트/알파 좀비가 차에 달라붙는 첫 프레임에 좌표가 비어 체력바 그라데이션이
   TypeError로 터지며 게임 루프가 멈추던 버그 수정 — 부착 즉시 cling 좌표 계산 + 유한값 가드 + loop 예외 안전장치 */
/* zr18 (2026-12-28): 10스테이지 확장(최종 13,600m · 1~3판 초반 지형 다양화) + 차량 18티어 가격·hp·연료·돌파력
   전 구간 단조 증가 곡선(역전 0건 · 경차→SUV 급상승 완화) — STAGES 메타의 pat/fuelFracs/bossFracs/alphaPacks로 일원화 */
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
      '.zr-root{--zr-vw:calc((100dvh - 215px) * 1.7778);width:100%;display:flex;flex-direction:column;align-items:center;gap:8px}',
      '.zr-stage-wrap{position:relative;width:min(100%,var(--zr-vw));max-width:none;aspect-ratio:960/540;border-radius:16px;overflow:hidden;',
      '  border:4px solid #180f2e;box-shadow:0 0 0 2px rgba(255,210,90,.34),0 16px 34px rgba(0,0,0,.55);background:#070a18;touch-action:none}',
      '.zr-root.is-garage .zr-stage-wrap{max-width:none}',
      '.zr-canvas{width:100%;height:100%;display:block;touch-action:none;cursor:crosshair}',
      '.zr-banner{position:absolute;left:50%;top:17%;transform:translate(-50%,-50%) scale(.88);z-index:8;pointer-events:none;opacity:0;',
      '  font-weight:900;font-size:clamp(15px,3.2vw,34px);letter-spacing:.02em;color:#ffe27a;text-align:center;white-space:nowrap;',
      '  text-shadow:0 3px 0 rgba(0,0,0,.88),0 0 18px rgba(255,180,40,.75);transition:opacity .18s ease,transform .18s ease}',
      '.zr-banner.show{opacity:1;transform:translate(-50%,-50%) scale(1)}',
      '.zr-banner.bad{color:#ff7488;text-shadow:0 3px 0 rgba(0,0,0,.88),0 0 18px rgba(255,60,90,.75)}',
      '.zr-banner.good{color:#8dffb8;text-shadow:0 3px 0 rgba(0,0,0,.88),0 0 18px rgba(60,255,150,.75)}',
      '.zr-wxbadge{position:absolute;left:50%;top:7px;transform:translateX(-50%);z-index:7;pointer-events:none;display:flex;align-items:center;gap:4px;',
      '  padding:2px 10px;border-radius:999px;background:rgba(8,12,30,.72);border:1.5px solid rgba(255,255,255,.32);color:#eef4ff;',
      '  font-size:11px;font-weight:900;letter-spacing:.01em;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.4);backdrop-filter:blur(2px)}',
      '.zr-wxbadge b{font-weight:900;color:#ffe27a}',
      '.zr-root.is-garage .zr-wxbadge{display:none}',
      '.zr-gtop{position:absolute;left:0;right:0;top:0;z-index:11;display:none;align-items:center;gap:6px;padding:6px 10px 16px;',
      '  background:linear-gradient(180deg,rgba(5,8,22,.9) 0%,rgba(5,8,22,.5) 68%,rgba(5,8,22,0) 100%);pointer-events:none}',
      '.zr-root.is-garage .zr-gtop{display:flex}',
      '.zr-gtop > *{pointer-events:auto}',
      '.zr-gtitle{font-size:13px;font-weight:900;color:#ffe27a;letter-spacing:.02em;white-space:nowrap;text-shadow:0 2px 0 rgba(0,0,0,.7)}',
      '.zr-gcar{font-size:11px;font-weight:900;color:#eef3ff;padding:2px 8px;border-radius:999px;background:rgba(255,255,255,.12);border:1px solid rgba(160,190,255,.4);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:190px}',
      '.zr-gday{font-size:11px;font-weight:900;color:#2a1502;padding:2px 8px;border-radius:999px;background:linear-gradient(180deg,#fff3a8,#ffc83d);border:1.5px solid #fff8d0;white-space:nowrap;box-shadow:0 2px 0 #8a4a00}',
      '.zr-glast{font-size:10.5px;font-weight:900;color:#b8ffe0;padding:2px 8px;border-radius:999px;background:rgba(52,245,165,.16);border:1px solid rgba(52,245,165,.5);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:230px}',
      '.zr-glast[hidden]{display:none}',
      '.zr-gpause{display:none;font-size:11px;font-weight:900;color:#2a1502;background:linear-gradient(180deg,#fff3a8,#ffc83d);border:1.5px solid #fff8d0;border-radius:999px;padding:2px 8px;white-space:nowrap}',
      '.zr-root.is-garage.is-paused .zr-gpause{display:inline-block}',
      '.zr-gprev{position:absolute;left:50%;top:44px;transform:translateX(-50%);z-index:10;pointer-events:none;display:inline-block;',
      '  max-width:92%;overflow:hidden;text-overflow:ellipsis;padding:2px 10px;border-radius:999px;background:linear-gradient(180deg,#f0c6ff,#c79bff);border:1.5px solid #fff;color:#1a0838;',
      '  font-size:10.5px;font-weight:900;line-height:1.35;white-space:nowrap;box-shadow:0 2px 0 #4a2a7a,0 0 14px rgba(200,150,255,.55)}',
      '.zr-gprev[hidden]{display:none}',
      '.zr-stages{display:flex;flex-wrap:wrap;gap:3px;flex:1 1 auto;justify-content:center;min-width:0}',
      '.zr-stagebtn{flex:0 1 auto;min-width:0;min-height:28px;border-radius:8px;font-size:9.5px;font-weight:900;padding:2px 7px;line-height:1.12;cursor:pointer;',
      '  border:2px solid #253066;background:#eef1ff;color:#1c2258;box-shadow:0 2px 0 #10174d;white-space:nowrap}',
      '.zr-stagebtn.is-active{background:linear-gradient(180deg,#ffe88f 0%,#ffb52e 55%,#ef8a12 100%);border-color:#fff0c0;color:#241302;box-shadow:0 2px 0 #8a4a00}',
      '.zr-stagebtn:disabled{opacity:.5;filter:grayscale(.6);cursor:not-allowed}',
      /* ── 최종 탈출 엔딩 오버레이 ── */
      '.zr-ending{position:absolute;inset:0;z-index:16;display:none;align-items:center;justify-content:center;padding:8px;overflow:auto;',
      '  background:linear-gradient(180deg,rgba(6,10,32,.5) 0%,rgba(4,6,20,.78) 100%)}',
      '.zr-ending.show{display:flex;animation:fadeIn .25s ease}',
      '.zr-ending .zr-confetti{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:0}',
      '.zr-ending .zr-confetti i{position:absolute;top:-16px;left:var(--cx);border-radius:2px;background:var(--cc);opacity:.95;',
      '  animation:zrConfettiFall var(--cd) linear var(--cdelay) infinite}',
      '@keyframes zrConfettiFall{0%{transform:translate(0,-20px) rotate(0deg)}25%{transform:translate(16px,calc(var(--fall) * .28)) rotate(150deg)}',
      '  50%{transform:translate(-14px,calc(var(--fall) * .55)) rotate(320deg)}75%{transform:translate(12px,calc(var(--fall) * .82)) rotate(480deg)}',
      '  100%{transform:translate(-6px,var(--fall)) rotate(660deg)}}',
      '.zr-ending-card{position:relative;z-index:1;pointer-events:auto;width:min(100%,540px);text-align:center;padding:12px 16px 12px;border-radius:18px;color:#fff;',
      '  background:linear-gradient(180deg,rgba(26,34,74,.94) 0%,rgba(10,14,36,.96) 100%);border:2.5px solid #ffd66b;',
      '  box-shadow:0 14px 34px rgba(0,0,0,.6),0 0 34px rgba(255,205,70,.35),inset 0 1px 0 rgba(255,255,255,.16)}',
      '.zr-end-top{display:inline-block;margin:0 0 3px;padding:2px 10px;border-radius:999px;background:linear-gradient(180deg,#ffe88f,#ffb52e);color:#2a1502;font-size:10px;font-weight:900;letter-spacing:.04em}',
      '.zr-end-heli{font-size:26px;line-height:1;margin:0 0 1px;animation:zrHeliBob 1.4s ease-in-out infinite}',
      '@keyframes zrHeliBob{0%,100%{transform:translateY(0) rotate(-3deg)}50%{transform:translateY(-6px) rotate(3deg)}}',
      '.zr-ending-card h2{margin:0 0 4px;font-size:clamp(17px,2.4vw,22px);font-weight:900;line-height:1.22;color:#fff3b0;letter-spacing:-.02em;',
      '  text-shadow:0 2px 0 rgba(0,0,0,.7),0 0 18px rgba(255,200,61,.55);word-break:keep-all}',
      '.zr-end-msg{margin:0 0 8px;font-size:11.5px;line-height:1.45;color:#d5def7;word-break:keep-all}',
      '.zr-end-msg b{color:#9dffc2}',
      '.zr-end-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin:0 0 7px}',
      '.zr-end-grid div{display:flex;flex-direction:column;gap:1px;padding:5px 8px;border-radius:10px;text-align:center;background:rgba(255,255,255,.08);border:1px solid rgba(160,190,255,.3)}',
      '.zr-end-grid span{font-size:9.5px;font-weight:800;color:#9fb0dd;letter-spacing:.02em}',
      '.zr-end-grid b{font-family:var(--mono);font-size:15px;font-weight:900;color:#ffe27a;line-height:1.25;word-break:keep-all}',
      '.zr-end-run{margin:0 0 8px;font-size:10.5px;font-weight:800;color:#b8ffe0;line-height:1.4}',
      '.zr-end-run b{color:#ffe27a;font-family:var(--mono)}',
      '.zr-end-actions{display:flex;gap:7px;justify-content:center;flex-wrap:wrap}',
      '.zr-endbtn{min-height:40px;font-size:12.5px;font-weight:900;padding:6px 10px;flex:1 1 180px;border-radius:11px}',
      '.zr-wallet{font-family:var(--mono);font-weight:900;font-size:12px;color:#3a1c04;background:linear-gradient(180deg,#ffe88f,#ffc83d);border:2px solid #fff0c0;',
      '  border-radius:999px;padding:3px 9px;white-space:nowrap;box-shadow:0 2px 0 #8a4a00;margin-left:auto}',
      '.zr-bottom{width:min(100%,var(--zr-vw));max-width:none;display:flex;align-items:stretch;gap:8px;padding:6px 8px;border-radius:14px;',
      '  background:linear-gradient(180deg,rgba(16,22,56,.95) 0%,rgba(8,12,32,.95) 100%);border:2px solid rgba(140,170,255,.34);',
      '  box-shadow:0 4px 0 rgba(0,0,0,.5),inset 0 1px 0 rgba(180,205,255,.16)}',
      '.zr-root.is-garage .zr-bottom,.zr-root:not(.is-garage) .zr-gsheet{display:none}',
      '.zr-touch{display:flex;align-items:stretch;gap:5px;flex:0 0 auto}',
      '.zr-tbtn{pointer-events:auto;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;',
      '  display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;',
      '  min-height:48px;min-width:76px;padding:4px 8px;font-size:12px;font-weight:900;border-radius:11px;line-height:1.05;white-space:nowrap;',
      '  border:2px solid rgba(255,255,255,.42);background:rgba(14,18,44,.74);color:#eef3ff;box-shadow:0 3px 0 rgba(0,0,0,.6);cursor:pointer}',
      '.zr-tbtn .zr-tl{display:block;font-size:12px;font-weight:900;letter-spacing:.01em;line-height:1.1}',
      '.zr-tbtn .zr-tk{display:block;font-family:var(--mono);font-size:9px;font-weight:900;line-height:1.2;padding:1px 5px;border-radius:5px;background:rgba(0,0,0,.42);border:1px solid rgba(255,255,255,.38);color:#fff}',
      '.zr-tbtn:active,.zr-tbtn.is-down{transform:translateY(2px);box-shadow:0 1px 0 rgba(0,0,0,.6);filter:brightness(1.18)}',
      '.zr-brake{background:linear-gradient(180deg,#f2808f 0%,#c0304a 55%,#8f1b30 100%);color:#fff;border-color:rgba(255,190,200,.65)}',
      '.zr-gas{background:linear-gradient(180deg,#ffe88f 0%,#ffb52e 55%,#ef8a12 100%);color:#241302;border-color:#fff0c0}',
      '.zr-jump{background:linear-gradient(180deg,#c8ffd9 0%,#2fe08e 55%,#129a5c 100%);color:#032615;border-color:#e2ffe9}',
      '.zr-boost{background:linear-gradient(180deg,#a8f0ff 0%,#28b6ff 55%,#1474e0 100%);color:#04182e;border-color:#c9f6ff}',
      '.zr-fire{background:linear-gradient(180deg,#7a4a24 0%,#4a2a14 60%,#2e1a0c 100%);color:#ffd98a;border-color:rgba(255,190,100,.6)}',
      '.zr-fire.is-empty{filter:grayscale(.55);opacity:.72}',
      '.zr-shop{background:linear-gradient(180deg,#f0c6ff 0%,#a66bff 52%,#6f3ad6 100%);color:#1a0838;border-color:#f2dcff}',
      '.zr-perf{flex:1 1 auto;min-width:0;display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:4px 9px;align-content:center;padding:2px 4px}',
      '.zr-stat{display:flex;flex-direction:column;gap:2px;min-width:0}',
      '.zr-stat span{display:flex;justify-content:space-between;gap:3px;font-size:8.5px;font-weight:800;color:#3d4d6b;white-space:nowrap}',
      '.zr-stat span b{color:#14213d;font-family:var(--mono);font-size:9px}',
      '.zr-bar{height:6px;border-radius:999px;background:#d7e0ec;overflow:hidden}',
      '.zr-bar i{display:block;height:100%;border-radius:999px;background:linear-gradient(90deg,#33e08a,#9dff6a)}',
      '.zr-bar.b2 i{background:linear-gradient(90deg,#38b6ff,#8de6ff)}',
      '.zr-bar.b3 i{background:linear-gradient(90deg,#ffb52e,#ffe27a)}',
      '.zr-bar.b4 i{background:linear-gradient(90deg,#ff5c7a,#ff9a6a)}',
      '.zr-gsheet{width:min(100%,var(--zr-vw));max-width:none;position:relative;z-index:14;display:flex;flex-direction:column;gap:6px;padding:8px 10px 8px;border-radius:16px;',
      '  background:linear-gradient(180deg,#f8fafd 0%,#e7edf6 100%);border:2px solid #e6ac00;color:#16213c;',
      '  box-shadow:0 12px 26px rgba(8,12,34,.45),inset 0 1px 0 #ffffff}',
      '.zr-tabs{display:flex;gap:5px;align-items:stretch}',
      '.zr-tabgrid{flex:1 1 auto;min-width:0;display:grid;grid-template-columns:repeat(10,minmax(0,1fr));gap:4px}',
      '.zr-tab{min-width:0;min-height:34px;border-radius:9px;border:2px solid #253066;background:#eef1ff;color:#25306a;font-weight:900;font-size:11.5px;padding:2px 2px;cursor:pointer;box-shadow:0 2px 0 #10174d;white-space:nowrap;letter-spacing:-.03em;display:flex;align-items:center;justify-content:center;line-height:1.1}',
      '.zr-tab.is-active{background:linear-gradient(180deg,#9df3c0 0%,#27c47a 60%,#128f57 100%);color:#04200f;border-color:#d8ffe8;box-shadow:0 2px 0 #075632}',
      '.zr-go{flex:0 0 auto;min-width:110px;min-height:34px;font-size:14px;font-weight:900;border-radius:10px;padding:4px 10px;',
      '  background:linear-gradient(180deg,#b6ffd6 0%,#38e58f 55%,#12a05e 100%) !important;border-color:#e2ffe9 !important;color:#032615 !important;box-shadow:0 3px 0 #075632 !important}',
      '.zr-tabbody{flex:1 1 auto;display:flex;flex-direction:column;gap:6px;background:#ffffff;border:2px solid #c2cee0;border-radius:10px;padding:7px 8px;',
      '  box-shadow:inset 0 1px 0 #ffffff,0 1px 2px rgba(22,33,60,.06);overflow-y:auto;min-height:0;scrollbar-width:thin}',
      '.zr-sect{display:flex;flex-direction:column;gap:5px}',
      '.zr-secttitle{display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:10.5px;font-weight:900;color:#1b3a63;letter-spacing:.02em;padding:0 1px}',
      '.zr-secttitle small{font-size:9px;color:#52648a;font-weight:700}',
      '.zr-hint{margin:0;font-size:9.5px;color:#33425f;line-height:1.35;text-align:center;padding:0 2px}',
      '.zr-hint b{color:#9a5a00}',
      '.zr-stats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:3px 9px;padding:5px 7px;border-radius:8px;background:#eef2f9;border:1px solid #c9d4e4}',
      '.zr-gstats{grid-template-columns:repeat(3,minmax(0,1fr))}',
      '.zr-carlist,.zr-wlist{display:flex;gap:6px;overflow-x:auto;padding:2px 2px 5px;scrollbar-width:thin;scroll-snap-type:x proximity}',
      '.zr-thumb{display:block;width:100%;height:auto;aspect-ratio:224/104;border-radius:8px;background:linear-gradient(180deg,#f1f6fd 0%,#cbdcef 100%);border:1px solid #93a8c4;box-shadow:inset 0 1px 0 #ffffff,0 1px 2px rgba(22,33,60,.10)}',
      '.zr-ce.has-thumb,.zr-tc-ic.has-thumb,.zr-wi.has-thumb{display:block;width:100%;font-size:0;line-height:0}',
      '.zr-tc-ic.has-thumb{flex:0 0 100%;width:100%;margin-bottom:1px}',
      '.zr-wi.has-thumb{margin-bottom:1px}',
      '.zr-car,.zr-wpn{flex:0 0 136px;scroll-snap-align:start;display:flex;flex-direction:column;align-items:flex-start;gap:3px;text-align:left;padding:6px 7px;border-radius:10px;cursor:pointer;',
      '  border:1.5px solid #b6c4d9;background:linear-gradient(180deg,#ffffff 0%,#edf2f9 100%);color:#16213c;font:inherit;-webkit-tap-highlight-color:transparent;box-shadow:0 1px 0 rgba(22,33,60,.10)}',
      '.zr-car:active,.zr-wpn:active{filter:brightness(.96)}',
      '.zr-car .zr-ce,.zr-wpn .zr-wi{font-size:22px;line-height:1}',
      '.zr-car .zr-ci,.zr-wpn .zr-wm{display:flex;flex-direction:column;gap:2px;min-width:0;width:100%}',
      '.zr-car b,.zr-wpn b{font-size:11.5px;font-weight:900;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}',
      '.zr-car small,.zr-wpn small{font-size:8.5px;color:#46566f;line-height:1.3;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}',
      '.zr-ct{align-self:flex-start;font-size:9px;font-weight:900;padding:2px 6px;border-radius:999px;white-space:nowrap;background:#e3e9f2;color:#1e3055;border:1px solid #c2cee0}',
      '.zr-car.is-sel{border-color:#e09a00;background:#fff3cc;box-shadow:0 0 0 2px #ffd23d inset}',
      '.zr-car.is-sel .zr-ct{background:#ffd23d;color:#3a1a04}',
      '.zr-car.is-owned .zr-ct{background:#d3f6e4;color:#0b6a42;border:1px solid #6fc99b}',
      '.zr-car.is-locked{opacity:.95;background:linear-gradient(180deg,#f1f4f9 0%,#e4eaf2 100%);border-color:#a9b8cd}',
      '.zr-car.is-locked .zr-ct{background:#e1e7f0;color:#33415c;border-color:#b3c0d4}',
      '.zr-car.is-next .zr-ct{background:linear-gradient(180deg,#ffe88f,#ffc83d);color:#3a1a04;border-color:#e6ac00}',
      '.zr-wpn.is-eq{border-color:#e09a00;background:#fff3cc;box-shadow:0 0 0 2px #ffd23d inset}',
      '.zr-wpn.is-locked{opacity:.95;background:linear-gradient(180deg,#f1f4f9 0%,#e4eaf2 100%);border-color:#a9b8cd}',
      '.zr-car.is-view,.zr-wpn.is-view,.zr-etd.is-view,.zr-part.is-view{border-color:#e09a00;box-shadow:0 0 0 2px #ffb300 inset}',
      '.zr-tlist{display:flex;gap:6px;overflow-x:auto;padding:2px 2px 5px;scrollbar-width:thin;scroll-snap-type:x proximity}',
      '.zr-tcard{flex:0 0 138px;scroll-snap-align:start;display:flex;flex-direction:column;gap:4px;text-align:left;padding:6px 7px;border-radius:10px;',
      '  border:1.5px solid #b6c4d9;background:linear-gradient(180deg,#ffffff 0%,#edf2f9 100%);color:#16213c;-webkit-tap-highlight-color:transparent;box-shadow:0 1px 0 rgba(22,33,60,.10)}',
      '.zr-tcard.is-sel{border-color:#e09a00;background:#fff3cc;box-shadow:0 0 0 2px #ffd23d inset}',
      '.zr-tcard.is-owned{border-color:#58b98a;background:#e3f8ee}',
      '.zr-tcard.is-next{border-color:#e0a800;background:#fffbe6;box-shadow:0 0 0 1px #ffd23d inset}',
      '.zr-tcard.is-locked{opacity:.95;background:linear-gradient(180deg,#f1f4f9 0%,#e4eaf2 100%);border-color:#a9b8cd}',
      '.zr-tcard.is-view{box-shadow:0 0 0 2px #ffb300 inset}',
      '.zr-tcard-top{display:flex;flex-wrap:wrap;align-items:center;gap:4px 5px;width:100%;background:transparent;border:0;padding:0;color:inherit;font:inherit;text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent}',
      '.zr-tcard-top:active{filter:brightness(.96)}',
      '.zr-tc-ic{font-size:20px;line-height:1;flex:0 0 auto}',
      '.zr-tc-tx{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:1px}',
      '.zr-tc-tx b{font-size:11px;font-weight:900;line-height:1.2;color:#16213c;white-space:normal;word-break:keep-all}',
      '.zr-gain{display:block;align-self:flex-start;max-width:100%;box-sizing:border-box;font-size:8px;font-weight:900;line-height:1.25;color:#0b5a8a;background:#e3f3ff;border:1px solid #a9d3ef;border-radius:5px;padding:1px 4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;letter-spacing:-.02em}',
      '.zr-gain-deco{color:#6a3fb0;background:#f0e7ff;border:1px solid #cdb8f0}',
      '.zr-tc-lv{flex:0 0 auto;align-self:flex-start;font-size:8.5px;font-weight:900;padding:1px 5px;border-radius:999px;background:#e3e9f2;color:#1e3055;border:1px solid #c2cee0;white-space:nowrap}',
      '.zr-tcard.is-sel .zr-tc-lv{background:#ffd23d;color:#3a1a04}',
      '.zr-tc-foot{margin-top:auto;display:flex;flex-direction:column;gap:3px}',
      '.zr-tc-foot .zr-buy{width:100%;min-height:28px;font-size:9.5px;padding:3px 4px}',
      '.zr-tc-tag{align-self:flex-start;font-size:8.5px;font-weight:900;padding:1px 6px;border-radius:999px;white-space:nowrap;background:#e3e9f2;color:#1e3055;border:1px solid #c2cee0}',
      '.zr-tc-tag.is-owned{background:#d3f6e4;color:#0b6a42;border:1px solid #6fc99b}',
      '.zr-tc-tag.is-nocoin{background:#ffe6d4;color:#9a3b00;border:1px solid #f0b48a}',
      '.zr-tc-tag.is-buy{background:#fff1c2;color:#7a4a00;border:1px solid #e0b030}',
      '.zr-pips{display:flex;gap:2px;margin-top:2px}',
      '.zr-pips i{width:13px;height:5px;border-radius:3px;background:#ccd6e6}',
      '.zr-pips i.on{background:linear-gradient(90deg,#ffd23d,#ff9f1c);box-shadow:0 0 6px rgba(255,200,61,.6)}',
      '.zr-etd-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(228px,1fr));gap:6px}',
      '.zr-etd{display:flex;flex-direction:column;gap:4px;padding:7px 8px;border-radius:10px;background:linear-gradient(180deg,#ffffff 0%,#edf2f9 100%);border:1.5px solid #b6c4d9;box-shadow:0 1px 0 rgba(22,33,60,.10)}',
      '.zr-etd-top{display:flex;align-items:center;gap:6px;background:transparent;border:0;padding:0;color:inherit;font:inherit;cursor:pointer;text-align:left;width:100%;-webkit-tap-highlight-color:transparent}',
      '.zr-etd-top:active{filter:brightness(.96)}',
      '.zr-etd-ic{font-size:20px;flex:0 0 auto;line-height:1}',
      '.zr-etd-tx{flex:1 1 auto;min-width:0;display:flex;flex-direction:column}',
      '.zr-etd-tx b{font-size:12px;font-weight:900;color:#16213c;white-space:nowrap}',
      '.zr-etd-tx b em{font-style:normal;font-size:8.5px;font-weight:800;color:#52648a;margin-left:4px;letter-spacing:.02em}',
      '.zr-etd-tx small{font-size:9px;font-weight:800;color:#8a5600}',
      '.zr-gauge{display:flex;gap:3px}',
      '.zr-gauge i{flex:1 1 0;height:9px;border-radius:3px;background:#d3dce9;box-shadow:inset 0 1px 2px rgba(22,33,60,.18)}',
      '.zr-gauge i.on{background:linear-gradient(180deg,#ffe27a 0%,#ffb52e 60%,#ef8a12 100%);box-shadow:0 0 6px rgba(255,200,61,.55)}',
      '.zr-gauge.k2 i.on{background:linear-gradient(180deg,#a8f0ff,#28b6ff);box-shadow:0 0 6px rgba(60,180,255,.5)}',
      '.zr-gauge.k3 i.on{background:linear-gradient(180deg,#b6ffd6,#2fe08e);box-shadow:0 0 6px rgba(60,255,150,.45)}',
      '.zr-gauge.k4 i.on{background:linear-gradient(180deg,#ffb0c0,#ff5c7a);box-shadow:0 0 6px rgba(255,90,120,.5)}',
      '.zr-etd-desc{font-size:8.8px;color:#44536f;line-height:1.3;word-break:keep-all;min-height:22px}',
      '.zr-etd-foot{display:flex;align-items:center;gap:4px}',
      '.zr-etd-foot .zr-buy{flex:1 1 auto;min-height:30px;font-size:10.5px}',
      '.zr-buy{flex:0 0 auto;min-height:30px;padding:3px 7px;border-radius:8px;border:2px solid #fff0c0;cursor:pointer;font-size:9.5px;font-weight:900;line-height:1.12;white-space:nowrap;',
      '  background:linear-gradient(180deg,#ffe88f 0%,#ffc83d 50%,#ff9f1c 100%);color:#2a1502;box-shadow:0 2px 0 #8a4a00}',
      '.zr-buy:active{transform:translateY(2px);box-shadow:0 1px 0 #8a4a00}',
      '.zr-buy:disabled{filter:grayscale(.5);opacity:.78;cursor:not-allowed;box-shadow:0 2px 0 #6b5a2a}',
      '.zr-buy.on{background:linear-gradient(180deg,#a6ffd0 0%,#2fe08e 55%,#129a5c 100%);border-color:#d8ffe8;color:#032615;box-shadow:0 2px 0 #075632}',
      '.zr-detail{display:flex;flex-direction:column;gap:4px;padding:6px 8px;border-radius:9px;background:linear-gradient(180deg,#fffbe8 0%,#fff1c9 100%);border:1.5px solid #e0a800;box-shadow:0 1px 3px rgba(22,33,60,.12)}',
      '.zr-dhead{display:flex;align-items:center;justify-content:space-between;gap:4px;font-size:10.5px;font-weight:900;color:#8a5600}',
      '.zr-dhead small{font-size:8.5px;color:#3d4c6b;font-weight:800}',
      '.zr-dclose{flex:0 0 auto;width:22px;height:22px;border-radius:7px;border:1.5px solid #b6c4d9;background:#ffffff;color:#16213c;font-size:10px;font-weight:900;cursor:pointer;line-height:1;padding:0}',
      '.zr-ddesc{margin:0;font-size:9px;color:#33415c;line-height:1.4;word-break:keep-all}',
      '.zr-drows{display:flex;flex-direction:column;gap:2px}',
      '.zr-drow{display:flex;align-items:center;justify-content:space-between;gap:4px;font-size:9px;font-weight:800;color:#33415c;padding:1px 4px;border-radius:5px;background:#ffffff;border:1px solid #ecdfb8}',
      '.zr-drow b{font-family:var(--mono);font-weight:900;color:#14213d;white-space:nowrap}',
      '.zr-drow b i{font-style:normal;color:#0b7a45}',
      '.zr-drow b em{font-style:normal;color:#9a5a00}',
      '.zr-dfoot{display:flex;align-items:center;gap:4px;flex-wrap:wrap}',
      '.zr-dfoot .zr-buy{flex:1 1 auto;min-height:32px;font-size:10.5px}',
      '.zr-short{width:100%;font-size:9px;font-weight:900;color:#8a4a00;background:#fff0d4;border:1px dashed #d99a1a;border-radius:6px;padding:3px 5px;line-height:1.35;text-align:center}',
      '.zr-dnote{font-size:9px;font-weight:800;color:#b0253b}',
      '.zr-tabtip{margin:0;font-size:9px;color:#8a5600;text-align:center;font-weight:800;line-height:1.35}',
      '.zr-paints{display:flex;gap:13px 4px;flex-wrap:wrap}',
      '.zr-paint{width:32px;height:24px;border-radius:7px;border:2px solid #94a3bd;cursor:pointer;padding:0;position:relative;box-shadow:0 2px 0 rgba(22,33,60,.22)}',
      '.zr-paint.is-active{border-color:#e09a00;box-shadow:0 0 0 2px rgba(240,165,0,.55),0 2px 0 rgba(22,33,60,.22)}',
      '.zr-paint small{position:absolute;left:0;right:0;bottom:-11px;font-size:7.5px;color:#33415c;font-weight:800;white-space:nowrap}',
      '.zr-paintrow{padding-bottom:11px}',
      '.zr-livlist{display:flex;gap:6px;overflow-x:auto;padding:2px 2px 5px;scrollbar-width:thin;scroll-snap-type:x proximity}',
      '.zr-livcard{flex:0 0 138px;scroll-snap-align:start;display:flex;flex-direction:column;gap:4px;text-align:left;padding:6px 7px;border-radius:10px;border:1.5px solid #b6c4d9;background:linear-gradient(180deg,#ffffff 0%,#edf2f9 100%);color:#16213c;box-shadow:0 1px 0 rgba(22,33,60,.10)}',
      '.zr-livcard.is-eq{border-color:#e09a00;background:#fff3cc;box-shadow:0 0 0 2px #ffd23d inset}',
      '.zr-livcard.is-owned{border-color:#58b98a;background:#e3f8ee}',
      '.zr-livcard.is-view{box-shadow:0 0 0 2px #ffb300 inset}',
      '.zr-livcard.is-locked{background:linear-gradient(180deg,#f1f4f9 0%,#e4eaf2 100%);border-color:#a9b8cd}',
      '.zr-livtop{display:block;width:100%;background:transparent;border:0;padding:0;cursor:pointer;text-align:left;color:inherit;font:inherit;-webkit-tap-highlight-color:transparent}',
      '.zr-livtop:active{filter:brightness(.96)}',
      '.zr-livtop .zr-thumb{display:block;width:100%;height:auto;aspect-ratio:224/104;border-radius:8px;background:linear-gradient(180deg,#f7fbff 0%,#dbe8f6 100%);border:1px solid #93a8c4;box-shadow:inset 0 1px 0 #ffffff,0 1px 2px rgba(22,33,60,.10)}',
      '.zr-livmeta{display:flex;align-items:center;gap:4px;width:100%;min-width:0}',
      '.zr-livmeta b{flex:1 1 auto;min-width:0;font-size:11px;font-weight:900;color:#16213c;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.zr-livmeta .zr-tc-lv{flex:0 0 auto}',
      '.zr-livfoot{display:flex;flex-direction:column;gap:3px;margin-top:auto}',
      '.zr-livfoot .zr-buy{width:100%;min-height:28px;font-size:9.5px;padding:3px 4px}',
      '.zr-livfoot .zr-tc-tag{align-self:center}',
      '.zr-wxbtns{display:flex;gap:3px;flex-wrap:wrap}',
      '.zr-wxbtn{flex:1 1 0;min-width:46px;min-height:28px;padding:2px 3px;border-radius:8px;border:1.6px solid #b6c4d9;background:#ffffff;',
      '  color:#22345c;font-size:9.5px;font-weight:900;cursor:pointer;white-space:nowrap;line-height:1.15}',
      '.zr-wxbtn.is-active{background:linear-gradient(180deg,#9df3c0 0%,#27c47a 60%,#128f57 100%);color:#04200f;border-color:#d8ffe8}',
      '.zr-toggle{width:100%;min-height:30px;padding:3px 6px;border-radius:9px;border:2px solid #b6c4d9;background:#ffffff;color:#22345c;font-size:9.5px;font-weight:900;cursor:pointer}',
      '.zr-toggle.on{border-color:#2aa86b;background:#d3f6e4;color:#0b6a42}',
      '.zr-reset{align-self:center;margin-top:1px;min-height:28px;padding:3px 10px;border-radius:999px;border:1.5px solid #e39aa4;background:#fff1f3;color:#a32036;font-size:9.5px;font-weight:800;cursor:pointer}',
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
      '.zr-bigbtn{min-height:46px;min-width:180px;font-size:16px;font-weight:900;padding:8px 22px;border-radius:12px}',
      '.zr-rgrid{display:grid;grid-template-columns:repeat(2,1fr);gap:5px;margin:0 0 8px}',
      '.zr-rgrid div{background:rgba(255,255,255,.08);border:1px solid rgba(160,190,255,.28);border-radius:10px;padding:4px 6px;text-align:center}',
      '.zr-rgrid span{display:block;font-size:9.5px;font-weight:800;color:#9fb0dd;letter-spacing:.03em}',
      '.zr-rgrid b{display:block;font-family:var(--mono);font-size:15px;font-weight:900;color:#ffe27a}',
      '.zr-ov-card .ov-actions{display:flex;flex-direction:column;gap:7px;justify-content:center;width:100%;margin-top:4px}',
      '.zr-ov-card .ov-actions .btn{width:100%;min-height:46px;font-size:13.5px;padding:8px 10px;border-radius:10px;flex:0 0 auto}',
      '.zr-ov-card .new-record{display:inline-block;margin:0 0 6px;padding:2px 10px;border-radius:999px;background:#ffd23d;color:#3a1a04;font-size:11.5px;font-weight:900}',
      '@media (max-width:859px){',
      '  body.in-game #game-view:has(.zr-root) .hud .pill{padding:3px 6px;min-width:0}',
      '  body.in-game #game-view:has(.zr-root) .hud .pill .lbl{font-size:8.5px}',
      '  body.in-game #game-view:has(.zr-root) .hud .pill .val{font-size:13px}',
      '  .zr-root{--zr-vw:0px}',
      '  .zr-stage-wrap,.zr-gsheet,.zr-bottom{width:100%;max-width:none}',
      '  .zr-gsheet{max-height:none}',
      '  .zr-bottom{flex-direction:column;gap:5px;padding:5px 5px}',
      '  .zr-touch{width:100%;gap:4px}',
      '  .zr-tbtn{flex:1 1 0;min-width:0;min-height:44px;padding:3px 1px;font-size:10px;border-radius:9px;gap:1px}',
      '  .zr-tbtn .zr-tl{font-size:10px}',
      '  .zr-tbtn .zr-tk{font-size:7.5px;padding:0 3px;border-radius:4px}',
      '  .zr-perf{width:100%;grid-template-columns:repeat(3,minmax(0,1fr));gap:3px 8px;padding:1px 2px}',
      '  .zr-stat span{font-size:8px}',
      '  .zr-stat span b{font-size:8px}',
      '  .zr-gtop{padding:4px 6px 11px;gap:3px 4px;flex-wrap:wrap;row-gap:4px}',
      '  .zr-gtitle{font-size:10.5px;order:1}',
      '  .zr-gday{order:1}',
      '  .zr-root.is-garage .zr-gcar{display:none}',
      '  .zr-root.is-garage .zr-glast{display:none}',
      '  .zr-glast{order:5;flex:1 0 100%;max-width:none;text-align:center}',
      '  .zr-root.is-garage.is-paused .zr-gpause{display:none}',
      '  .zr-root.is-garage .zr-banner{top:37%;font-size:13px}',
      '  .zr-stages{order:4;flex:1 0 100%;gap:4px;padding-top:1px;display:grid;grid-template-columns:repeat(5,minmax(0,1fr))}',
      '  .zr-stagebtn{flex:1 1 0;font-size:8.5px;padding:2px 1px;min-height:27px;border-radius:7px}',
      '  .zr-wallet{order:2;font-size:10.5px;padding:2px 6px}',
      '  .zr-gprev{top:auto;bottom:5px;font-size:9px;padding:1px 8px}',
      '  .zr-ending{padding:3px}',
      '  .zr-ending-card{width:100%;padding:4px 6px 4px;border-radius:12px;border-width:2px}',
      '  .zr-end-top{font-size:8px;padding:1px 7px;margin-bottom:1px}',
      '  .zr-end-heli{display:none}',
      '  .zr-ending-card h2{font-size:13px;line-height:1.18;margin-bottom:2px}',
      '  .zr-end-msg{font-size:8.5px;line-height:1.3;margin-bottom:3px}',
      '  .zr-end-grid{gap:3px;margin-bottom:4px}',
      '  .zr-end-grid div{padding:2px 4px;border-radius:7px}',
      '  .zr-end-grid span{font-size:7.5px}',
      '  .zr-end-grid b{font-size:11px}',
      '  .zr-end-run{font-size:8px;margin-bottom:4px}',
      '  .zr-end-actions{gap:4px}',
      '  .zr-endbtn{min-height:30px;font-size:10px;padding:3px 5px;flex:1 1 120px;border-radius:8px}',
      '  .zr-gsheet{padding:6px 6px;gap:5px}',
      '  .zr-tabs{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px;align-items:stretch}',
      '  .zr-tabgrid{grid-template-columns:repeat(3,minmax(0,1fr));gap:3px}',
      '  .zr-tab{font-size:10px;min-height:30px;padding:2px 1px;border-radius:8px;letter-spacing:-.04em}',
      '  .zr-go{min-width:76px;font-size:12px;min-height:30px;padding:2px 4px;display:flex;align-items:center;justify-content:center;text-align:center;line-height:1.12}',
      '  .zr-tcard,.zr-livcard{flex:0 0 132px}',
      '  .zr-tabbody{padding:6px 6px;overflow-y:visible}',
      '  .zr-gstats{grid-template-columns:repeat(2,minmax(0,1fr))}',
      '  .zr-etd-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:5px}',
      '  .zr-banner{font-size:14px;white-space:normal;text-align:center;width:92%}',
      '  .zr-ov{position:fixed;inset:0;z-index:60;padding:12px}',
      '  .zr-ov-card{padding:8px 9px 8px;border-radius:12px}',
      '  .zr-ov-card h3{font-size:15px;margin-bottom:2px}',
      '  .zr-ovsub{font-size:10.5px;margin-bottom:4px}',
      '  .zr-ovcar{font-size:10px;padding:2px 8px;margin-bottom:4px}',
      '  .zr-bigbtn{min-height:38px;min-width:140px;font-size:14px;padding:5px 16px}',
      '  .zr-rgrid{gap:3px;margin-bottom:5px}',
      '  .zr-rgrid div{padding:3px 4px}',
      '  .zr-rgrid span{font-size:8px}',
      '  .zr-rgrid b{font-size:12px}',
      '  .zr-ov-card .ov-actions{gap:6px}',
      '  .zr-ov-card .ov-actions .btn{min-height:44px;font-size:13px;padding:7px 8px}',
      '  .zr-ov-card .new-record{margin-bottom:4px;font-size:10px}',
      '  .zr-hint{font-size:9px}',
      '}',
      '@media (min-width:860px){',
      '  body.in-game #game-view:has(.zr-root) .mame-marquee{display:none}',
      '  body.in-game #game-view:has(.zr-root) .mame-cab{margin-top:4px;padding:6px 8px 6px}',
      '  body.in-game #game-view:has(.zr-root) .mame-screen{padding:6px 8px 8px}',
      '  body.in-game #game-view:has(.zr-root) .game-head{margin:0 0 2px}',
      '  body.in-game #game-view:has(.zr-root) .game-head .sub{display:none}',
      '  body.in-game #game-view:has(.zr-root) .hud{margin-bottom:2px;padding:2px 0}',
      '  body.in-game #game-view:has(.zr-root) .page{padding:0 6px 4px;max-width:none}',
      '  body.in-game .zr-root{--zr-vw:calc((100dvh - 210px) * 1.7778)}',
      '  body.in-game .zr-root.is-garage{--zr-vw:calc((100dvh - 170px) * 1.7778)}',
      '  body.in-game .zr-root.is-garage .zr-gsheet{max-width:none;margin-top:calc(var(--zr-vw) * -0.253 - 8px);max-height:calc(var(--zr-vw) * 0.253);overflow:hidden}',
      '  body.in-game .zr-root.is-garage .zr-tabbody{max-height:none}',
      '  body.in-game .zr-etd-grid{grid-template-columns:repeat(6,minmax(0,1fr))}',
      '  body.in-game .zr-etd-desc{min-height:34px}',
      '  body.in-game .zr-root > #game-guide.one-line{display:none}',
      '  body.in-game #game-view:has(.zr-root){--game-w:calc((100dvh - 210px) * 1.7778)}',
      '  body.in-game.game-zoomed .zr-root, body.in-game #game-view:fullscreen .zr-root{--zr-vw:calc((100dvh - 120px) * 1.7778)}',
      '  body.in-game.game-zoomed .zr-root.is-garage, body.in-game #game-view:fullscreen .zr-root.is-garage{--zr-vw:calc((100dvh - 90px) * 1.7778)}',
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

  /* ── 도색 상점 10종 (red=기본 무료 · 나머지는 코인으로 구매·장착) ──────── */
  var PAINTS = {
    red:    { name: '빨강 (기본)', main: '#df3a3a', light: '#ff8f7a', dark: '#8b1b24', rim: '#ffd28a', cost: 0 },
    blue:   { name: '블루',   main: '#2f7cf6', light: '#8fd4ff', dark: '#123a8f', rim: '#bfe6ff', cost: 24 },
    yellow: { name: '옐로우', main: '#f2bd2a', light: '#fff08a', dark: '#966408', rim: '#fff7c2', cost: 44 },
    green:  { name: '네온 그린', main: '#22e06a', light: '#b6ffb0', dark: '#0a7a3a', rim: '#d8ffcf', cost: 68 },
    white:  { name: '화이트', main: '#eef3fa', light: '#ffffff', dark: '#9fb0c8', rim: '#ffffff', cost: 92 },
    black:  { name: '다크 블랙', main: '#2c313d', light: '#77819a', dark: '#0c0f17', rim: '#8f9ab5', cost: 120 },
    purple: { name: '퍼플',   main: '#8b4de0', light: '#d3a8ff', dark: '#3f1e7a', rim: '#e6ccff', cost: 152 },
    camo:   { name: '군용 카모', main: '#5d6d3b', light: '#93a761', dark: '#2d381d', rim: '#c9d69a', cost: 180 },
    metal:  { name: '메탈릭', main: '#b7c2d1', light: '#ffffff', dark: '#586377', rim: '#eef6ff', cost: 210 },
    gold:   { name: '골드',   main: '#e8b62a', light: '#fff1a8', dark: '#8a5a08', rim: '#fff3b0', cost: 300 },
    ghost:  { name: '실루엣', main: '#3a4761', light: '#55678a', dark: '#1c2538', rim: '#60718f', cost: 0 }
  };
  var PAINT_ORDER = ['red', 'blue', 'yellow', 'green', 'white', 'black', 'purple', 'camo', 'metal', 'gold'];

  /* ── 차량 문양(데칼) 상점 7종 (none=기본 무료) ─────────────────────── */
  var DECALS = {
    none:      { name: '없음', cost: 0, desc: '문양 없이 깔끔한 민짜 차체' },
    stripe:    { name: '레이싱 스트라이프', cost: 36, desc: '차체를 가로지르는 쌍줄 레이싱 스트라이프' },
    star:      { name: '별 · 군용 마크', cost: 68, desc: '군용 별 엠블럼과 스텐실 마크' },
    shark:     { name: '상어 이빨', cost: 92, desc: '전투기 스타일의 날카로운 상어 입과 이빨' },
    lightning: { name: '번개', cost: 112, desc: '차체를 가르는 노란 번개 볼트' },
    flame:     { name: '불꽃', cost: 136, desc: '뒤에서 앞으로 치솟는 화염 문양' },
    skull:     { name: '해골', cost: 164, desc: '교차 뼈 위의 해골 엠블럼' },
    eagle:     { name: '독수리', cost: 196, desc: '날개를 활짝 편 독수리 엠블럼' },
    lion:      { name: '사자', cost: 230, desc: '왕관을 쓴 사자 갈기 엠블럼' },
    tiger:     { name: '호랑이', cost: 270, desc: '줄무늬가 선명한 호랑이 얼굴 엠블럼' }
  };
  var DECAL_ORDER = ['none', 'stripe', 'star', 'shark', 'lightning', 'flame', 'skull', 'eagle', 'lion', 'tiger'];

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

  /* ── zr12/zr18: 스테이지별 대기 색감 (1~10 스테이지 뚜렷한 분위기 구분) ───────── */
  var STAGE_ATMO = [
    { name: 'dusty',   top: '255,196,120', topA: 0.16, bot: '255,120,60',  botA: 0.10, sun: '255,236,180', rayA: 0.12, tint: '255,180,90',  tintA: 0.05, mesa: '#7a3a44', mesa2: '#5c2c3c', fog: '255,170,96',  fogA: 0.10 },
    { name: 'crimson', top: '255,140,110', topA: 0.15, bot: '180,50,60',   botA: 0.12, sun: '255,190,150', rayA: 0.10, tint: '255,110,90',  tintA: 0.06, mesa: '#6b2c3c', mesa2: '#4a1f33', fog: '255,120,90',  fogA: 0.10 },
    { name: 'teal',    top: '120,235,200', topA: 0.12, bot: '40,120,110',  botA: 0.12, sun: '190,255,230', rayA: 0.08, tint: '80,210,180',  tintA: 0.06, mesa: '#2f5450', mesa2: '#21403f', fog: '110,220,190', fogA: 0.10 },
    { name: 'blood',   top: '255,90,70',   topA: 0.20, bot: '150,20,40',   botA: 0.18, sun: '255,150,110', rayA: 0.14, tint: '255,60,50',   tintA: 0.08, mesa: '#6a1c2a', mesa2: '#3d1220', fog: '220,70,60',   fogA: 0.12 },
    { name: 'storm',   top: '150,120,255', topA: 0.18, bot: '40,30,110',   botA: 0.16, sun: '200,180,255', rayA: 0.10, tint: '110,90,230',  tintA: 0.08, mesa: '#2c2458', mesa2: '#1c1840', fog: '130,110,230', fogA: 0.12 },
    { name: 'rust',    top: '220,140,80',  topA: 0.15, bot: '90,70,60',    botA: 0.12, sun: '255,200,140', rayA: 0.10, tint: '200,120,70',  tintA: 0.06, mesa: '#5a4340', mesa2: '#3e2f30', fog: '210,140,90',  fogA: 0.11 },
    { name: 'mist',    top: '170,205,225', topA: 0.16, bot: '60,100,130',  botA: 0.14, sun: '220,240,255', rayA: 0.08, tint: '130,180,210', tintA: 0.07, mesa: '#3c5566', mesa2: '#2a3f50', fog: '180,215,235', fogA: 0.14 },
    { name: 'ember',   top: '255,120,60',  topA: 0.20, bot: '90,18,16',    botA: 0.18, sun: '255,170,90',  rayA: 0.14, tint: '255,90,40',   tintA: 0.09, mesa: '#4a1a18', mesa2: '#2e0f10', fog: '255,110,50',  fogA: 0.13 },
    { name: 'tarmac',  top: '130,160,190', topA: 0.14, bot: '30,44,64',    botA: 0.14, sun: '230,235,200', rayA: 0.09, tint: '255,210,90',  tintA: 0.05, mesa: '#26384c', mesa2: '#1a2838', fog: '150,175,200', fogA: 0.12 },
    { name: 'dawn',    top: '255,215,140', topA: 0.18, bot: '255,150,110', botA: 0.14, sun: '255,240,200', rayA: 0.14, tint: '255,200,120', tintA: 0.07, mesa: '#6a4a58', mesa2: '#453044', fog: '255,210,150', fogA: 0.12 }
  ];
  function stageAtmo() { return STAGE_ATMO[clamp(((ST && ST.idx) || 1) - 1, 0, STAGE_ATMO.length - 1)]; }

  /* ── 장갑 3부위 (전면·측면·후면) — 모든 차량 공용 업그레이드 ───────── */
  var ARMOR_PARTS = [
    { id: 'front', icon: '🛡️', name: '전면 장갑', desc: '가시 강철 범퍼 · 정면 충돌 피해 -15%/Lv · 돌파력 +10%/Lv', color: 'b1' },
    { id: 'side', icon: '🛡️', name: '측면 장갑', desc: '사이드 강철 플레이트 · 매달린 좀비·측면 피해 -15%/Lv', color: 'b2' },
    { id: 'rear', icon: '🛡️', name: '후면 장갑', desc: '리어 가드 · 착지·후방 피해 -15%/Lv', color: 'b3' }
  ];
  var ARMOR_COSTS = [55, 130, 260, 480, 820];

  /* ── 18단계 순차 진화 차량 (🚗 경차 → 👑 슈퍼 탱크 · 이륜차 3종 제외) ────── */
  /* maxSpeed: px/s · accel: px/s² · grip: 마찰계수 · hp/연료/부스트: 기본값 · hitPower: 돌파력 */
  var VEHICLES = {
    compact: {
      id: 'compact', name: '경차', emoji: '🚗', cost: 0, tier: 1, shape: 'compact',
      tag: '작지만 튼튼한 시작 경차', len: 128, wb: 86, wheelR: 17, axleY: 12, restExt: 9, mass: 0.88,
      bodyH: 36, cargoH: 0, maxSpeed: 760, accel: 800, grip: 1.00, hp: 68, fuel: 40, burn: 0.95,
      hitPower: 20, boost: 48, boostMul: 0.94
    },
    sedan: {
      id: 'sedan', name: '승용차', emoji: '🚙', cost: 650, tier: 2, shape: 'sedan',
      tag: '균형 잡힌 승용차', len: 152, wb: 100, wheelR: 18, axleY: 13, restExt: 10, mass: 1.0,
      bodyH: 42, cargoH: 0, maxSpeed: 880, accel: 740, grip: 1.10, hp: 102, fuel: 48, burn: 0.95,
      hitPower: 34, boost: 62, boostMul: 1.0
    },
    suv: {
      id: 'suv', name: 'SUV', emoji: '🚐', cost: 1100, tier: 3, shape: 'suv',
      tag: '험지에 강한 SUV', len: 168, wb: 110, wheelR: 21, axleY: 14, restExt: 11, mass: 1.2,
      bodyH: 50, cargoH: 0, maxSpeed: 940, accel: 780, grip: 1.20, hp: 132, fuel: 56, burn: 0.95,
      hitPower: 46, boost: 70, boostMul: 1.0
    },
    muscle: {
      id: 'muscle', name: '머슬카', emoji: '🏎️', cost: 1700, tier: 5, shape: 'muscle',
      tag: '폭발적인 배기량', len: 178, wb: 116, wheelR: 19, axleY: 13, restExt: 10, mass: 1.12,
      bodyH: 42, cargoH: 0, maxSpeed: 1040, accel: 860, grip: 1.16, hp: 174, fuel: 65, burn: 0.95,
      hitPower: 66, boost: 85, boostMul: 1.08
    },
    super: {
      id: 'super', name: '슈퍼카', emoji: '🏁', cost: 2250, tier: 6, shape: 'super',
      tag: '최고속도 끝판왕', len: 182, wb: 120, wheelR: 18, axleY: 12, restExt: 9, mass: 1.0,
      bodyH: 36, cargoH: 0, maxSpeed: 1180, accel: 960, grip: 1.28, hp: 198, fuel: 69, burn: 0.95,
      hitPower: 76, boost: 95, boostMul: 1.16
    },
    pickup: {
      id: 'pickup', name: '소형 화물차', emoji: '🛻', cost: 2900, tier: 7, shape: 'pickup',
      tag: '짐칸에 장비를 싣는 화물차', len: 176, wb: 116, wheelR: 21, axleY: 14, restExt: 11, mass: 1.4,
      bodyH: 46, cargoH: 16, maxSpeed: 1080, accel: 860, grip: 1.24, hp: 232, fuel: 75, burn: 0.95,
      hitPower: 88, boost: 84, boostMul: 1.02
    },
    truck: {
      id: 'truck', name: '중형 트럭', emoji: '🚚', cost: 3600, tier: 9, shape: 'truck', scale: 1.05,
      tag: '묵직한 내구와 돌파력', len: 218, wb: 142, wheelR: 24, axleY: 16, restExt: 12, mass: 2.1,
      bodyH: 60, cargoH: 20, maxSpeed: 1000, accel: 770, grip: 1.30, hp: 295, fuel: 86, burn: 0.95,
      hitPower: 114, boost: 76, boostMul: 0.96
    },
    bigtruck: {
      id: 'bigtruck', name: '대형 트럭', emoji: '🚛', cost: 5400, tier: 12, shape: 'bigtruck', scale: 1.14,
      tag: '철벽 같은 대형 트럭', len: 258, wb: 170, wheelR: 28, axleY: 18, restExt: 13, mass: 3.2,
      bodyH: 74, cargoH: 26, maxSpeed: 960, accel: 690, grip: 1.36, hp: 405, fuel: 102, burn: 0.95,
      hitPower: 150, boost: 66, boostMul: 0.9
    },
    jeep: {
      id: 'jeep', name: '군용 지프', emoji: '🧭', cost: 4200, tier: 10, shape: 'jeep',
      tag: '거친 지형용 군용 4WD', len: 160, wb: 104, wheelR: 20, axleY: 14, restExt: 11, mass: 1.35,
      bodyH: 44, cargoH: 0, maxSpeed: 1080, accel: 840, grip: 1.42, hp: 330, fuel: 90, burn: 0.95,
      hitPower: 128, boost: 82, boostMul: 1.02
    },
    apc: {
      id: 'apc', name: '장갑차', emoji: '🛡️', cost: 8300, tier: 15, shape: 'apc', scale: 1.13,
      tag: '장갑으로 감싼 6륜 장갑차', len: 214, wb: 138, wheelR: 24, axleY: 16, restExt: 12, mass: 2.75,
      bodyH: 52, cargoH: 0, maxSpeed: 1040, accel: 790, grip: 1.52, hp: 500, fuel: 118, burn: 0.95,
      hitPower: 182, boost: 78, boostMul: 0.98
    },
    tank: {
      id: 'tank', name: '탱크', emoji: '🚜', cost: 10800, tier: 17, shape: 'tank', scale: 1.22,
      tag: '무엇이든 밀어붙이는 전차', len: 254, wb: 164, wheelR: 27, axleY: 17, restExt: 12, mass: 3.8,
      bodyH: 56, cargoH: 0, maxSpeed: 1020, accel: 750, grip: 1.72, hp: 615, fuel: 128, burn: 0.95,
      hitPower: 232, boost: 96, boostMul: 1.05, jumpMul: 1.22
    },
    /* ── 2026-12-20 확장: Earn to Die식 개조차·군용 장비·최종 슈퍼 탱크 ── */
    buggy: {
      id: 'buggy', name: '사막 버기', emoji: '🏜️', cost: 1400, tier: 4, shape: 'buggy',
      tag: '사구를 가르는 개조 버기카', len: 140, wb: 92, wheelR: 20, axleY: 13, restExt: 12, mass: 0.9,
      bodyH: 30, cargoH: 0, maxSpeed: 990, accel: 880, grip: 1.18, hp: 152, fuel: 60, burn: 0.95,
      hitPower: 56, boost: 78, boostMul: 1.05
    },
    humvee: {
      id: 'humvee', name: '군용 험비', emoji: '🪖', cost: 3400, tier: 8, shape: 'humvee', scale: 1.03,
      tag: '방탄 철판을 두른 군용 험비', len: 170, wb: 112, wheelR: 23, axleY: 15, restExt: 12, mass: 1.5,
      bodyH: 48, cargoH: 0, maxSpeed: 1000, accel: 800, grip: 1.34, hp: 260, fuel: 80, burn: 0.95,
      hitPower: 100, boost: 82, boostMul: 1.04
    },
    schoolbus: {
      id: 'schoolbus', name: '스쿨버스', emoji: '🚌', cost: 4800, tier: 11, shape: 'schoolbus', scale: 1.09,
      tag: '좀비 떼를 통째로 밀어버리는 스쿨버스', len: 236, wb: 150, wheelR: 24, axleY: 16, restExt: 12, mass: 2.4,
      bodyH: 62, cargoH: 16, maxSpeed: 920, accel: 700, grip: 1.28, hp: 365, fuel: 96, burn: 0.95,
      hitPower: 138, boost: 74, boostMul: 0.96
    },
    firetruck: {
      id: 'firetruck', name: '소방차', emoji: '🚒', cost: 6200, tier: 13, shape: 'firetruck', scale: 1.11,
      tag: '사이렌을 울리는 붉은 소방차', len: 228, wb: 148, wheelR: 26, axleY: 17, restExt: 13, mass: 2.9,
      bodyH: 64, cargoH: 18, maxSpeed: 960, accel: 730, grip: 1.32, hp: 435, fuel: 108, burn: 0.95,
      hitPower: 160, boost: 80, boostMul: 0.98
    },
    miltruck: {
      id: 'miltruck', name: '군용 수송 트럭', emoji: '🎖️', cost: 7200, tier: 14, shape: 'miltruck', scale: 1.11,
      tag: '병력을 수송하는 군용 수송 트럭', len: 226, wb: 146, wheelR: 26, axleY: 17, restExt: 13, mass: 3.0,
      bodyH: 62, cargoH: 20, maxSpeed: 960, accel: 740, grip: 1.38, hp: 465, fuel: 114, burn: 0.95,
      hitPower: 170, boost: 84, boostMul: 1.0
    },
    mlrs: {
      id: 'mlrs', name: '다연장 미사일 장갑차', emoji: '🚀', cost: 9500, tier: 16, shape: 'mlrs', scale: 1.19,
      tag: '로켓 발사관을 얹은 다연장 미사일 장갑차', len: 222, wb: 140, wheelR: 24, axleY: 16, restExt: 12, mass: 2.95,
      bodyH: 56, cargoH: 0, maxSpeed: 1020, accel: 780, grip: 1.5, hp: 545, fuel: 122, burn: 0.95,
      hitPower: 198, boost: 100, boostMul: 1.12
    },
    supertank: {
      id: 'supertank', name: '슈퍼 탱크', emoji: '👑', cost: 12500, tier: 18, shape: 'supertank', scale: 1.32,
      tag: '로켓 부스터로 하늘을 나는 최종 병기 탱크', len: 286, wb: 186, wheelR: 30, axleY: 19, restExt: 13, mass: 3.8,
      bodyH: 60, cargoH: 0, maxSpeed: 1080, accel: 800, grip: 1.74, hp: 700, fuel: 136, burn: 0.95,
      hitPower: 265, boost: 170, boostMul: 1.75, jumpMul: 1.62
    }
  };
  var VEH_ORDER = ['compact', 'sedan', 'suv', 'buggy', 'muscle', 'super', 'pickup', 'humvee', 'truck', 'jeep', 'schoolbus', 'bigtruck', 'firetruck', 'miltruck', 'apc', 'mlrs', 'tank', 'supertank'];
  function vehIdx(id) { return VEH_ORDER.indexOf(id); }
  /* 차량 구매 선행 조건 없음: 코인만 충분하면 어떤 차량이든 바로 구매·장착할 수 있다 */
  function vehUnlocked(id) { return !!VEHICLES[id]; }

  /* ── 부품 6종 (《Earn to Die》 스타일 · 5단계 강화) ──────────────────── */
  var PART_COSTS = [45, 110, 230, 420, 700];
  var PARTS = [
    { id: 'engine', icon: '⚙️', name: '엔진', en: 'Engine', desc: '최고속도 +8% · 가속 +6% (단계당)', color: 'k3' },
    { id: 'gearbox', icon: '🔧', name: '변속기', en: 'Gearbox', desc: '등판 가속 +12% · 돌파력 +4% (단계당)', color: 'k2' },
    { id: 'wheels', icon: '🛞', name: '바퀴 · 타이어', en: 'Wheels', desc: '접지력 +10% · 충격 흡수 · 험지 안정 (단계당)', color: 'k2' },
    { id: 'boost', icon: '💨', name: '부스터', en: 'Booster', desc: '니트로 용량 +25% · 점프 추진력 +22% (단계당)', color: 'k2' },
    { id: 'fuel', icon: '⛽', name: '연료통', en: 'Fuel Tank', desc: '연료량 +16% (단계당)', color: 'k3' },
    { id: 'exhaust', icon: '💨', name: '배기관', en: 'Exhaust', desc: '최고속도 +3% · 가속 +4% (단계당) · 배기 연기·불꽃 연출', color: 'k1' },
    { id: 'armor', icon: '🛡️', name: '차체 장갑', en: 'Armor', desc: '내구도 +22% · 충돌 피해 -5% (단계당)', color: 'k4' }
  ];
  var PART_MAX = 5;
  var TAB_IDS = ['garage', 'engine', 'gearbox', 'wheels', 'boost', 'fuel', 'armor', 'exhaust', 'weapon', 'livery'];
  function normTab(tab) { if (tab === 'tune' || tab === 'parts') return 'engine'; return TAB_IDS.indexOf(tab) >= 0 ? tab : 'garage'; }
  function partById(id) { for (var i = 0; i < PARTS.length; i++) if (PARTS[i].id === id) return PARTS[i]; return null; }
  function armorPartById(id) { for (var i = 0; i < ARMOR_PARTS.length; i++) if (ARMOR_PARTS[i].id === id) return ARMOR_PARTS[i]; return null; }

  /* ── 부품·장갑 테마 아이템 (Lv.0 싼 것 → Lv.5 비싼 것, 모든 차량 공용 · 돈만 있으면 로켓 부스터까지) ── */
  var PART_TIERS = {
    engine: [
      { icon: '⚙️', name: '스크랩 2기통', desc: '폐차장에서 건져낸 녹슨 2기통 — 그래도 굴러는 간다' },
      { icon: '🔧', name: '트윈 터보 V4', desc: '터보 두 개로 숨을 불어넣은 경량 V4' },
      { icon: '🏎️', name: '머슬 V8', desc: '묵직한 배기음을 뿜는 V8 머슬 블록' },
      { icon: '🌀', name: '슈퍼차저 V10', desc: '커다란 블로워가 달린 V10 슈퍼차저' },
      { icon: '⚡', name: '하이퍼 트윈터보 V12', desc: '쌍 터보로 끌어올린 V12 하이퍼 엔진' },
      { icon: '🔥', name: '제트 터빈 X', desc: '항공기용 제트 터빈을 차체에 얹은 최종 엔진' }
    ],
    gearbox: [
      { icon: '⚙️', name: '그릿 3단 기어', desc: '변속할 때마다 덜컥거리는 투박한 3단' },
      { icon: '🔧', name: '쇼트 4단 스트리트', desc: '폐차 부품을 짜맞춘 짧은 4단 스트리트 미션' },
      { icon: '🛠️', name: '스포츠 5단 미션', desc: '등판에서 힘을 제대로 뽑아주는 5단' },
      { icon: '🏁', name: '6단 시퀀셜 RS', desc: '레이싱용 6단 시퀀셜 변속기' },
      { icon: '🚛', name: '8단 토크마스터', desc: '대형 차량용 8단 헤비듀티 미션' },
      { icon: '⚡', name: '10단 하이퍼 DCT', desc: '10단 하이퍼 트랜스미션 — 힘 손실 제로' }
    ],
    wheels: [
      { icon: '🛞', name: '스크랩 슬릭', desc: '바람이 살짝 빠진 얇은 기본 슬릭 타이어' },
      { icon: '🛞', name: '스틸 로드 그립', desc: '홈이 파인 튼튼한 도로용 타이어' },
      { icon: '🛞', name: '오프로드 크롤러', desc: '굵은 트레드의 오프로드 크롤러' },
      { icon: '⚙️', name: '스파이크 크러셔', desc: '못과 가시를 박아 좀비를 밟아버린다' },
      { icon: '🛞', name: '몬스터 타이탄 휠', desc: '거대한 몬스터 트럭 바퀴' },
      { icon: '⛓️', name: '타이탄 무한궤도', desc: '탱크용 무한궤도 — 어떤 지형도 무섭지 않다' }
    ],
    boost: [
      { icon: '💨', name: '쇠파이프 수제 탱크', desc: '페트병과 호스, 쇠파이프로 만든 수제 부스터' },
      { icon: '💨', name: '에어 블라스트 실린더', desc: '압축 공기를 한 번에 뿜어내는 실린더' },
      { icon: '🧪', name: '니트로 블루 실린더', desc: '파란 불꽃을 뿜는 니트로 실린더' },
      { icon: '🧯', name: '트윈 니트로 오버부스트', desc: '쌍 니트로 탱크로 두 배의 추진력' },
      { icon: '🚀', name: '로켓 부스터', desc: '뒤에 매단 로켓 노즐이 불꽃을 뿜는다' },
      { icon: '🚀', name: '하이퍼 로켓 부스터', desc: '군용 하이퍼 로켓 — 하늘을 가른다' }
    ],
    fuel: [
      { icon: '⛽', name: '생존자 페트병 탱크', desc: '페트병에 담아온 연료 — 언제나 모자라다' },
      { icon: '⛽', name: '밀리터리 제리캔', desc: '녹슨 군용 제리캔' },
      { icon: '🛢️', name: '스틸 옥탄 탱크', desc: '두툼한 철제 연료통' },
      { icon: '🛢️', name: '롱레인지 연료탱크', desc: '트럭용 대용량 연료탱크' },
      { icon: '🛩️', name: '에어로 윙 연료탱크', desc: '항공기 날개 속 연료탱크' },
      { icon: '⚛️', name: '플라즈마 코어 탱크', desc: '거의 마르지 않는 핵융합 연료 코어' }
    ],
    exhaust: [
      { icon: '⚙️', name: '순정 스틸 파이프', desc: '공장에서 나온 그대로의 순정 배기 파이프' },
      { icon: '🔩', name: '트윈 스틸 머플러', desc: '두 갈래로 뻗은 스틸 머플러' },
      { icon: '✨', name: '크롬 스포츠 듀얼', desc: '번쩍이는 크롬 듀얼 배기구' },
      { icon: '🏁', name: '랠리 스택 배기', desc: '지붕 위로 솟은 랠리 스택 파이프' },
      { icon: '🚛', name: '헤비 스택 트윈', desc: '대형 트럭용 쌍발 상향 스택' },
      { icon: '🔥', name: '파이어 하이퍼 배기', desc: '불꽃을 뿜어내는 하이퍼 배기관' }
    ],
    armor: [
      { icon: '🪵', name: '민짜 차체', desc: '덧댄 장갑 없이 철판 그대로' },
      { icon: '🪵', name: '스크랩 우드 플레이트', desc: '못으로 박아댄 나무 판자' },
      { icon: '🛡️', name: '웰디드 스틸 플레이트', desc: '폐차 철판을 용접해 덧댔다' },
      { icon: '🔩', name: '리벳드 아머 플레이트', desc: '리벳으로 고정한 강판 장갑' },
      { icon: '🛡️', name: '슬랫 반응 장갑', desc: '충격을 흘려보내는 슬랫 장갑' },
      { icon: '🛡️', name: '리액티브 노바 아머', desc: '군용 반응 장갑으로 차체를 감쌌다' }
    ]
  };
  var ARMOR_TIERS = {
    front: [
      { icon: '🚫', name: '없음', desc: '전면 장갑 없음 — 정면 충돌 피해를 그대로 받는다' },
      { icon: '🛡️', name: '스파이크 램 바', desc: '고철을 용접한 스파이크 램 바' },
      { icon: '🛡️', name: '헤비 스틸 범퍼', desc: '두꺼운 강철 범퍼' },
      { icon: '⚔️', name: '스파이크 배시 범퍼', desc: '가시가 박힌 강철 배시 범퍼' },
      { icon: '⚙️', name: '데몰리션 배시 플레이트', desc: '건물 철거용 배시 판을 범퍼에 덧댔다' },
      { icon: '🛡️', name: '타이탄 램 아머', desc: '두꺼운 강판을 겹겹이 댄 최종 프론트 아머' }
    ],
    side: [
      { icon: '🚫', name: '없음', desc: '측면 장갑 없음 — 매달린 좀비에게 그대로 물린다' },
      { icon: '🛡️', name: '스크랩 도어 플레이트', desc: '폐차 문짝을 덧댄 측면 철판' },
      { icon: '🛡️', name: '사이드 아머 플레이트', desc: '강철 측면 플레이트' },
      { icon: '🛡️', name: '스파이크 도어 가드', desc: '가시가 달린 도어가드' },
      { icon: '🛡️', name: '리벳 슬랫 사이드 아머', desc: '슬랫 형태의 사이드 아머' },
      { icon: '🛡️', name: '리액티브 노바 사이드', desc: '군용 리액티브 사이드 아머' }
    ],
    rear: [
      { icon: '🚫', name: '없음', desc: '후면 장갑 없음 — 착지·후방 피해를 그대로 받는다' },
      { icon: '🛡️', name: '우드 플랭크 리어 가드', desc: '판자를 엮은 리어 가드' },
      { icon: '🛡️', name: '헤비 스틸 리어 범퍼', desc: '두꺼운 스틸 리어 범퍼' },
      { icon: '🛡️', name: '스파이크 리어 배시', desc: '가시가 달린 리어 가드' },
      { icon: '🛡️', name: '타이탄 리어 아머', desc: '두꺼운 헤비 리어 아머' },
      { icon: '🛡️', name: '리액티브 노바 리어', desc: '군용 리액티브 리어 아머' }
    ]
  };
  function partTier(id, lvl, isArmor) {
    var arr = (isArmor ? ARMOR_TIERS[id] : PART_TIERS[id]) || null;
    if (!arr) return null;
    return arr[clamp(Math.floor(Number(lvl) || 0), 0, arr.length - 1)];
  }

  /* ── 무기 9종 순차 진화 (🗡️ 범퍼 칼날 → 🚀 미사일 · 해금 + 3단계 강화) ───── */
  var WEAPONS = {
    /* 2026-12-23: 첫 번째 무기를 앞 범퍼에 장착하는 범퍼 칼날(근접 절단 램)로 전면 교체 */
    bumperblade: {
      id: 'bumperblade', icon: '🗡️', name: '범퍼 칼날', kind: 'melee', cost: 0, upBase: 50, maxLvl: 3, dmgStep: 0.5, rateStep: 0.25,
      range: 42, rate: 2.6, dmg: 20, projSpeed: 0, spread: 0, sfx: 'slash', spin: false, ammo: 0,
      gain: '공격+50 · 연사+25',
      desc: '차 앞 범퍼에 비스듬히 달아낸 강철 칼날. 부딪히는 좀비를 베어 가른다.',
      stat: '연사 2.6/s · 피해 20 · 근접 · 탄약 무한',
      tiers: [
        { icon: '🗡️', name: '스크랩 커터 칼날', desc: '폐철판을 갈아 만든 한쪽 날 범퍼 칼날' },
        { icon: '⚔️', name: '쌍날 소우 램', desc: '앞 범퍼 위아래에 톱니 칼날을 세운 쌍날 램' },
        { icon: '🪚', name: '쵸퍼 바이저 블레이드', desc: '커다란 굽은 톱니 칼날을 단 최종 절단 램' }
      ]
    },
    blade: {
      id: 'blade', icon: '🛡️', name: '범퍼 배시', kind: 'melee', cost: 110, upBase: 120, maxLvl: 5, dmgStep: 0.35, rateStep: 0.2,
      range: 46, rate: 3.0, dmg: 32, projSpeed: 0, spread: 0, sfx: 'whoosh', spin: false, ammo: 0,
      gain: '공격+35 · 연사+20',
      desc: '차 앞 범퍼에 딱 붙여 다는 중장비·매드맥스 스타일 배시 부착물. 탄약 없이 부딪히는 좀비를 갈아버린다.',
      stat: '연사 3.0/s · 피해 32 · 근접 · 탄약 무한',
      tiers: [
        { icon: '🛡️', name: '강철 범퍼 가드', desc: '폐강철을 범퍼에 덧댄 두꺼운 강철 가드' },
        { icon: '⚔️', name: '톱니 스파이크 범퍼', desc: '앞면에 톱니 가시를 박은 스파이크 범퍼' },
        { icon: '🚜', name: '헤비 도저 불도저', desc: '유압 암으로 버틴 중장비 불도저 삽' },
        { icon: '⚙️', name: '회전 톱날 범퍼', desc: '고속 회전하는 강철 톱날을 단 절단 범퍼' },
        { icon: '👑', name: '풀 아머 램 범퍼', desc: '장갑 강판과 램 프롱을 풀 장착한 최종 범퍼' }
      ]
    },
    pistol: {
      id: 'pistol', icon: '🔫', name: '권총', kind: 'bullet', cost: 300, upBase: 230,
      range: 380, rate: 3.2, dmg: 24, projSpeed: 1450, spread: 0.03, sfx: 'gun', spin: false, ammo: 36,
      desc: '정확하고 안정적인 기본 총기. 탄약이 넉넉해요.', stat: '연사 3.2/s · 피해 24 · 사거리 380'
    },
    shotgun: {
      id: 'shotgun', icon: '💥', name: '산탄총', kind: 'bullet', cost: 620, upBase: 480,
      range: 280, rate: 1.5, dmg: 13, pellets: 5, projSpeed: 1250, spread: 0.20, sfx: 'gun', spin: false, ammo: 18,
      desc: '한 발에 5개의 탄알이 부채꼴로 퍼져 가까운 좀비 떼를 쓸어버린다.', stat: '연사 1.5/s · 5발 산탄 · 피해 13×5 · 사거리 280'
    },
    flamer: {
      id: 'flamer', icon: '🔥', name: '화염방사기', kind: 'flame', cost: 1100, upBase: 800,
      range: 250, rate: 0, dmg: 60, projSpeed: 0, spread: 0.42, sfx: 'whoosh', spin: false, ammo: 120, drain: 13,
      desc: '전방 부채꼴로 불길을 뿜어 뭉친 좀비를 태운다.', stat: '초당 피해 60 · 사거리 250'
    },
    gatling: {
      id: 'gatling', icon: '⚙️', name: '기관총 (발칸)', kind: 'bullet', cost: 1800, upBase: 1300,
      range: 470, rate: 24, dmg: 10, projSpeed: 1850, spread: 0.085, sfx: 'gun', spin: true, ammo: 220,
      desc: '6연장 개틀링으로 탄을 쏟아낸다. 좀비 무리에 압도적.', stat: '연사 24/s · 피해 10 · 사거리 470'
    },
    cannon: {
      id: 'cannon', icon: '💣', name: '대포', kind: 'shell', cost: 2600, upBase: 1900,
      range: 640, rate: 1.0, dmg: 125, aoe: 112, projSpeed: 1080, spread: 0.02, sfx: 'cannon', spin: false, ammo: 9,
      desc: '폭발 탄환으로 한 방에 여러 좀비를 날린다. 반동 주의.', stat: '연사 1.0/s · 폭발 피해 125 · 범위 112'
    },
    missile: {
      id: 'missile', icon: '🚀', name: '유도 미사일', kind: 'missile', cost: 3600, upBase: 2700,
      range: 780, rate: 0.85, dmg: 185, aoe: 125, projSpeed: 620, spread: 0.05, sfx: 'missile', spin: false, ammo: 6,
      desc: '좀비를 스스로 추적해 폭발하는 유도탄.', stat: '연사 0.85/s · 폭발 피해 185 · 범위 125'
    },
    laser: {
      id: 'laser', icon: '⚡', name: '레이저 캐논', kind: 'laser', cost: 4600, upBase: 3400,
      range: 560, rate: 0, dmg: 110, projSpeed: 0, spread: 0.012, sfx: 'laser', spin: false, ammo: 70, drain: 13,
      gain: '관통 · 공격+50',
      desc: '앞좌석 지붕 포탑에서 뿜어내는 관통 레이저 빔. 일직선 위의 좀비를 모조리 태워버린다.',
      stat: '초당 피해 110 · 관통 빔 · 사거리 560'
    }
  };
  var WEAPON_ORDER = ['bumperblade', 'blade', 'pistol', 'shotgun', 'flamer', 'gatling', 'cannon', 'missile', 'laser'];
  var WEAPON_MAX = 3;
  function weaponMaxLvl(id) { var w = WEAPONS[id]; return (w && w.maxLvl) || WEAPON_MAX; }
  function wDmgMul(w, lvl) { var step = (w && w.dmgStep != null) ? w.dmgStep : 0.5; return 1 + step * (Math.max(1, lvl || 1) - 1); }
  function wRateMul(w, lvl) { var step = (w && w.rateStep != null) ? w.rateStep : 0.3; return 1 + step * (Math.max(1, lvl || 1) - 1); }
  function weaponTierName(wid, lvl) {
    var w = WEAPONS[wid]; if (!w || !w.tiers) return '';
    var t = w.tiers[clamp(Math.floor(Number(lvl) || 1) - 1, 0, w.tiers.length - 1)];
    return t ? t.name : '';
  }
  function weaponUnlocked(id) { return !!WEAPONS[id]; }
  function weaponUpgradeCost(id, nextLvl) {
    var w = WEAPONS[id];
    var c = (w.upBase != null ? w.upBase : w.cost);
    if (weaponMaxLvl(id) > WEAPON_MAX) return Math.round(c * (0.8 + 0.6 * (nextLvl - 2)));
    return Math.round(c * (nextLvl === 2 ? 0.8 : 1.4));
  }
  function weaponAmmoMax(id, lvl) {
    var w = WEAPONS[id]; if (!w || w.kind === 'melee') return 0;
    return Math.round((w.ammo || 0) * (1 + 0.5 * (Math.max(1, lvl || 1) - 1)));
  }
  function weaponAmmoLabel(id, lvl) { var w = WEAPONS[id]; if (!w) return ''; return w.kind === 'melee' ? '무한' : (weaponAmmoMax(id, lvl) + '발'); }

  /* ── 파츠 장착 위치(아트 좌표) ─────────────────────────────────────
     앞 범퍼 앞 = 배시 부착물 · 보닛(후드) 위 = 노출형 엔진 ·
     앞좌석 지붕(루프 앞쪽) 위 = 무기 포탑 · 뒷좌석 지붕(루프 뒤쪽) 위 = 부스터 ── */
  var WEAPON_MOUNT = {
    compact: { x: 5, y: -33, barrel: 20 },
    sedan: { x: 8, y: -29, barrel: 22 },
    suv: { x: 10, y: -32, barrel: 22 },
    buggy: { x: 2, y: -45, barrel: 18 },
    muscle: { x: 4, y: -25, barrel: 24 },
    super: { x: 2, y: -22, barrel: 24 },
    pickup: { x: 10, y: -28, barrel: 22 },
    humvee: { x: 30, y: -39, barrel: 24 },
    truck: { x: 68, y: -33, barrel: 24 },
    bigtruck: { x: 78, y: -49, barrel: 24 },
    jeep: { x: 8, y: -27, barrel: 22 },
    schoolbus: { x: 82, y: -41, barrel: 24 },
    firetruck: { x: 84, y: -42, barrel: 24 },
    miltruck: { x: 56, y: -38, barrel: 24 },
    apc: { x: 20, y: -24, barrel: 24 },
    mlrs: { x: 6, y: -55, barrel: 22 },
    tank: { x: 10, y: -40, barrel: 24 },
    supertank: { x: 12, y: -47, barrel: 24 }
  };
  /* 보닛(후드) 위 노출형 엔진: 장착점(표면 y)과 후드 경사각(rad, +면 앞쪽이 낮아짐) */
  var ENGINE_MOUNT = {
    compact: { x: 40, y: -10.5, a: 0.10 },
    sedan: { x: 50, y: -9, a: 0.08 },
    suv: { x: 50, y: -9.3, a: 0.07 },
    buggy: { x: 42, y: -7, a: 0.04 },
    muscle: { x: 46, y: -7.1, a: 0.04 },
    super: { x: 46, y: -7, a: 0.07 },
    pickup: { x: 48, y: -9.3, a: 0.06 },
    humvee: { x: 74, y: -12, a: 0.22 },
    truck: { x: 72, y: -33, a: 0.20 },
    bigtruck: { x: 80, y: -49.5, a: 0.06 },
    jeep: { x: 48, y: -10, a: 0.02 },
    schoolbus: { x: 84, y: -41, a: 0.05 },
    firetruck: { x: 86, y: -42, a: 0.05 },
    miltruck: { x: 52, y: -37.5, a: 0.10 },
    apc: { x: 50, y: -16.5, a: 0.31 },
    mlrs: { x: 60, y: -16, a: 0.30 },
    tank: { x: 72, y: -13.5, a: 0.28 },
    supertank: { x: 84, y: -14.5, a: 0.28 }
  };
  /* 뒷좌석 지붕(루프 뒤쪽) 위 부스터: 왼쪽(뒤꼭지) 끝 장착점과 경사각(t, -면 뒤쪽이 낮아짐) */
  var BOOSTER_MOUNT = {
    compact: { x: -29, y: -33, t: 0 },
    sedan: { x: -22, y: -29, t: 0 },
    suv: { x: -32, y: -31.5, t: 0 },
    buggy: { x: -19, y: -45, t: 0 },
    muscle: { x: -14, y: -25, t: 0 },
    super: { x: -18, y: -21.5, t: 0 },
    pickup: { x: -10, y: -27.5, t: 0 },
    humvee: { x: -22, y: -38.5, t: 0 },
    truck: { x: 16, y: -33, t: 0 },
    jeep: { x: -26, y: -26.5, t: 0 },
    schoolbus: { x: -70, y: -41, t: 0 },
    bigtruck: { x: 10, y: -50, t: 0 },
    firetruck: { x: -46, y: -42, t: 0 },
    miltruck: { x: 20, y: -38, t: 0 },
    apc: { x: -38, y: -24, t: 0 },
    mlrs: { x: -84, y: -42, t: -0.16 },
    tank: { x: -102, y: -7, t: -0.31 },
    supertank: { x: -116, y: -8.5, t: -0.32 }
  };
  /* ── 좀비 4종 ───────────────────────────────────────────────────── */
  var ZTYPES = {
    walker: { id: 'walker', name: '일반 좀비', hp: 26, speed: 42, dps: 2.2, reward: 2, r: 16, h: 50, crush: 150, shake: 380, crushMul: 1.0, crushDmg: 0.8, gem: 0 },
    runner: { id: 'runner', name: '러너 좀비', hp: 20, speed: 155, dps: 1.8, reward: 3, r: 15, h: 48, crush: 160, shake: 420, crushMul: 1.0, crushDmg: 0.8, gem: 0 },
    brute:  { id: 'brute',  name: '아머 좀비', hp: 150, speed: 52, dps: 7.5, reward: 8, r: 26, h: 84, crush: 480, shake: 600, crushMul: 0.55, crushDmg: 4.5, gem: 1, armored: true },
    alpha:  { id: 'alpha',  name: '알파 좀비', hp: 460, speed: 66, dps: 15, reward: 30, r: 34, h: 118, crush: 640, shake: 760, crushMul: 0.32, crushDmg: 9, gem: 1, armored: true, boss: true }
  };

  /* ── 부서지는 장애물 3종 ─────────────────────────────────────────── */
  var OBST_KINDS = {
    crate: { id: 'crate', name: '나무 상자', w: 48, h: 42, hp: 62, coins: 2 },
    wire:  { id: 'wire',  name: '철조망 바리케이드', w: 66, h: 36, hp: 52, coins: 1 },
    drum:  { id: 'drum',  name: '드럼통', w: 32, h: 46, hp: 40, coins: 1 },
    /* 후반 스테이지용 중장갑 장애물: 돌파력(hitPower)이 받쳐줘야 단번에 부순다 */
    wreck:     { id: 'wreck',     name: '폐차 더미',      w: 96, h: 66, hp: 300, coins: 4, hard: true, req: 150 },
    barricade: { id: 'barricade', name: '높은 바리케이드', w: 96, h: 84, hp: 380, coins: 5, hard: true, req: 190 },
    steel:     { id: 'steel',     name: '철골 장애물',     w: 82, h: 96, hp: 460, coins: 6, hard: true, req: 230 }
  };

  /* ── 스테이지 10종 (zr18 · 2026-12-28): 1~3 기본(초반 지형 다양화), 4 황무지 고속도로(5,500m), 5 군사 대피소 외곽 검문소(7,500m),
     6 산업단지(8,800m), 7 댐 교량(10,000m), 8 정유 공장(11,200m), 9 군용 활주로(12,400m), 10 최후의 구조 헬기 기지(13,600m · final) ── */
  /* 2026-12-22 zr11: 4·5스테이지 점프대 rampRise를 90~104→74~86 / 96~110→78~90으로 살짝 낮춰 가장 느린 경차(부품 0단계)도 부스트+점프로 모든 계곡을 넘도록 조정 */
  /* 2026-12-28 zr18: 지형 패턴 pat · 연료통 fuelFracs · 알파 bossFracs/alphaPacks를 각 스테이지 메타로 이동 */
  var STAGES = [
    { n: 1, goalM: 1500, seed: 2911, clearBonus: 100, wave: { runner: 0.16, brute: 0.00, alpha: 0.000 }, speedMul: 1.00, gap: [190, 240], rampRise: [56, 70], hill: [70, 110], climb: [112, 134], hpMul: 1.00, hordeBonus: 0, heavy: 0.00, name: '황폐한 도시 외곽', short: '도시 외곽',
      fuelFracs: [0.2,0.5,0.8], bossFracs: [0.62], alphaPacks: [],
      pat: ['hill','horde','bumps','gapJ','horde','underpass','hill','horde','gapB','bumps','horde','gapJ','hill','horde'] },
    { n: 2, goalM: 2500, seed: 2922, clearBonus: 200, wave: { runner: 0.24, brute: 0.09, alpha: 0.000 }, speedMul: 1.12, gap: [270, 330], rampRise: [70, 84], hill: [95, 140], climb: [158, 180], hpMul: 1.02, hordeBonus: 0, heavy: 0.08, name: '무너진 고속도로', short: '고속도로',
      fuelFracs: [0.22,0.52,0.82], bossFracs: [0.55,0.85], alphaPacks: [],
      pat: ['horde','climbD','gapB','overpass','hill','horde','underpass','bumps','horde','gapJ','climbD','overpass','hill','horde','gapB','underpass','horde'] },
    { n: 3, goalM: 4000, seed: 2933, clearBonus: 350, wave: { runner: 0.30, brute: 0.15, alpha: 0.000 }, speedMul: 1.25, gap: [330, 410], rampRise: [84, 98], hill: [110, 165], climb: [205, 227], hpMul: 1.04, hordeBonus: 1, heavy: 0.22, name: '봉쇄된 교외 도로', short: '교외 도로',
      fuelFracs: [0.22,0.52,0.82], bossFracs: [0.45,0.68,0.88], alphaPacks: [[0.58,0.584]],
      pat: ['gapJ','hill','horde','climbD','overpass','horde','bumps','underpass','gapB','horde','climbD','hill','horde','overpass','gapJ','underpass','bumps','horde'] },
    { n: 4, goalM: 5500, seed: 2944, clearBonus: 650, wave: { runner: 0.30, brute: 0.24, alpha: 0.010 }, speedMul: 1.36, gap: [365, 440], rampRise: [74, 86], hill: [125, 185], climb: [236, 262], hpMul: 1.12, hordeBonus: 2, heavy: 0.52, name: '붉은 황무지 고속도로', short: '황무지 고속도로',
      fuelFracs: [0.22,0.52,0.82], bossFracs: [0.28,0.52,0.74,0.9], alphaPacks: [[0.62,0.624]],
      pat: ['climbD','horde','gapB','overpass','hill','horde','underpass','gapJ','bumps','horde','climbD','overpass','gapB','horde','hill','underpass','horde','gapJ'] },
    { n: 5, goalM: 7500, seed: 2955, clearBonus: 1000, wave: { runner: 0.30, brute: 0.28, alpha: 0.018 }, speedMul: 1.46, gap: [372, 442], rampRise: [78, 90], hill: [140, 205], climb: [272, 300], hpMul: 1.16, hordeBonus: 2, heavy: 0.72, name: '군사 대피소 외곽 검문소', short: '대피소 검문소',
      fuelFracs: [0.22,0.52,0.82], bossFracs: [0.2,0.38,0.56,0.74,0.9], alphaPacks: [[0.47,0.474]],
      pat: ['horde','climbD','gapB','overpass','underpass','hill','horde','gapJ','climbD','bumps','horde','overpass','gapB','underpass','climbD','horde','gapJ','hill'] },
    { n: 6, goalM: 8800, seed: 2966, clearBonus: 1500, wave: { runner: 0.30, brute: 0.30, alpha: 0.006 }, speedMul: 1.52, gap: [378, 448], rampRise: [80, 92], hill: [150, 215], climb: [285, 312], hpMul: 1.20, hordeBonus: 2, heavy: 0.80, name: '폐허가 된 산업단지', short: '산업단지',
      fuelFracs: [0.14,0.4,0.64,0.86], bossFracs: [0.16,0.32,0.48,0.64,0.8,0.93], alphaPacks: [[0.4,0.404],[0.72,0.724]],
      pat: ['hill','gapB','horde','overpass','climbD','horde','underpass','bumps','gapJ','horde','overpass','hill','climbD','horde','gapB','underpass','horde'] },
    { n: 7, goalM: 10000, seed: 2977, clearBonus: 2100, wave: { runner: 0.30, brute: 0.32, alpha: 0.010 }, speedMul: 1.58, gap: [384, 454], rampRise: [82, 94], hill: [160, 225], climb: [298, 324], hpMul: 1.24, hordeBonus: 2, heavy: 0.86, name: '무너진 댐 교량', short: '댐 교량',
      fuelFracs: [0.14,0.4,0.64,0.86], bossFracs: [0.13,0.26,0.39,0.52,0.65,0.78,0.89,0.95], alphaPacks: [[0.35,0.354,0.358],[0.63,0.634,0.638]],
      pat: ['bumps','horde','underpass','gapB','overpass','climbD','horde','gapJ','hill','horde','overpass','underpass','climbD','gapB','horde','gapJ','bumps','horde'] },
    { n: 8, goalM: 11200, seed: 2988, clearBonus: 2900, wave: { runner: 0.30, brute: 0.32, alpha: 0.006 }, speedMul: 1.64, gap: [390, 460], rampRise: [84, 96], hill: [170, 235], climb: [310, 336], hpMul: 1.28, hordeBonus: 3, heavy: 0.92, name: '불타는 정유 공장 지대', short: '정유 공장',
      fuelFracs: [0.14,0.4,0.64,0.86], bossFracs: [0.12,0.24,0.36,0.48,0.6,0.72,0.84,0.94], alphaPacks: [[0.3,0.304,0.308],[0.54,0.544,0.548],[0.78,0.784,0.788]],
      pat: ['gapB','horde','overpass','climbD','underpass','hill','horde','gapJ','overpass','bumps','horde','climbD','gapB','underpass','horde','hill','gapJ','overpass','horde'] },
    { n: 9, goalM: 12400, seed: 2999, clearBonus: 3900, wave: { runner: 0.32, brute: 0.34, alpha: 0.006 }, speedMul: 1.70, gap: [396, 466], rampRise: [86, 98], hill: [180, 245], climb: [322, 348], hpMul: 1.32, hordeBonus: 3, heavy: 0.96, name: '폐쇄된 군용 활주로', short: '군용 활주로',
      fuelFracs: [0.14,0.4,0.64,0.86], bossFracs: [0.11,0.22,0.33,0.44,0.55,0.66,0.77,0.87,0.95], alphaPacks: [[0.275,0.279,0.283],[0.5,0.504,0.508],[0.715,0.719,0.723],[0.9,0.904,0.908]],
      pat: ['climbD','overpass','horde','gapB','underpass','horde','hill','gapJ','climbD','bumps','horde','overpass','gapB','underpass','horde','gapJ','hill','horde'] },
    { n: 10, goalM: 13600, seed: 3010, clearBonus: 5200, wave: { runner: 0.34, brute: 0.36, alpha: 0.006 }, speedMul: 1.76, gap: [402, 472], rampRise: [88, 100], hill: [190, 255], climb: [334, 360], hpMul: 1.36, hordeBonus: 3, heavy: 1.00, name: '최후의 구조 헬기 기지', short: '구조 기지', final: true,
      fuelFracs: [0.14,0.4,0.64,0.86], bossFracs: [0.1,0.2,0.3,0.4,0.5,0.6,0.7,0.8,0.9,0.96], alphaPacks: [[0.25,0.254,0.258],[0.45,0.454,0.458],[0.65,0.654,0.658],[0.85,0.854,0.858]],
      pat: ['horde','gapJ','climbD','overpass','gapB','horde','underpass','bumps','horde','gapJ','overpass','climbD','gapB','horde','underpass','hill','horde','gapJ','overpass','gapB','horde'] }
  ];
  function isFinalStage(n) { return !!(STAGES[n - 1] && STAGES[n - 1].final); }

  /* ── 저장 ───────────────────────────────────────────────────────── */
  var SAVE_KEY = 'zombieroad_save';
  var BEST_KEY = 'best_zombieroad';
  /* v3 (2026-12-20): 이륜차(자전거·스쿠터·오토바이) 제거 — 시작 차량을 🚗 경차로 변경.
     구버전 세이브는 1회성으로 경차 1대 · 범퍼 칼날 Lv.1 · 부품 6종·장갑 Lv.0(미장착) · 코인 0 최하위 상태로 되돌린다. */
  var SAVE_VER = 3;
  var migratedSave = false;

  function defaultSave() {
    var w = {};
    WEAPON_ORDER.forEach(function (id) { w[id] = { owned: false, lvl: 0 }; });
    w.bumperblade = { owned: true, lvl: 1 };
    return {
      saveVer: SAVE_VER,
      coins: 0,
      owned: ['compact'],
      car: 'compact',
      parts: { engine: 0, gearbox: 0, wheels: 0, boost: 0, fuel: 0, exhaust: 0, armor: 0 },
      armorParts: { front: 0, side: 0, rear: 0 },
      paint: 'red',
      paints: ['red'],
      decal: 'none',
      decals: ['none'],
      weapons: w,
      weapon: 'bumperblade',
      autoFire: true,
      stage: 1,
      unlockedStage: 1,
      stats: (function () { var o = {}; STAGES.forEach(function (st) { o[st.n] = { best: 0, clears: 0 }; }); return o; })(),
      runs: 0,
      day: 0,
      totalKills: 0,
      escapes: 0,
      weather: 'auto',
      bgm: true
    };
  }
  /* 도색·문양 보유 목록 마이그레이션: 예전 세이브에서 고르던 도색은 보유 상태로 유지하고,
     red / none 은 항상 기본 보유한다. */
  function migrateLooks(d, s) {
    var own = [];
    if (Array.isArray(s.paints)) s.paints.forEach(function (id) { if (PAINTS[id] && id !== 'ghost' && own.indexOf(id) < 0) own.push(id); });
    if (own.indexOf('red') < 0) own.unshift('red');
    if (PAINTS[s.paint] && s.paint !== 'ghost') { d.paint = s.paint; if (own.indexOf(s.paint) < 0) own.push(s.paint); }
    if (own.indexOf(d.paint) < 0) d.paint = 'red';
    d.paints = own;
    var dow = [];
    if (Array.isArray(s.decals)) s.decals.forEach(function (id) { if (DECALS[id] && dow.indexOf(id) < 0) dow.push(id); });
    if (dow.indexOf('none') < 0) dow.unshift('none');
    if (DECALS[s.decal]) { d.decal = s.decal; if (dow.indexOf(s.decal) < 0) dow.push(s.decal); }
    if (dow.indexOf(d.decal) < 0) d.decal = 'none';
    d.decals = dow;
  }
  function loadSave() {
    var d = defaultSave();
    var raw = null;
    try { raw = Arcade.storage.get(SAVE_KEY, null); } catch (e) { raw = null; }
    if (!raw || typeof raw !== 'object') return d;
    var s = raw;
    /* 구버전 세이브(v2 이하) 1회성 전환: 차량=🚗 경차 1대(이륜차 제거) · 무기=🗡️ 범퍼 칼날 Lv.1 ·
       부품 6종·장갑 3부위(차체 장갑 포함) 모두 Lv.0(미장착) · 코인 0 으로 깔끔히 되돌린다.
       스테이지 해금/기록·날씨·도색·BGM 설정만 유지한다. */
    if (!(Number(s.saveVer) >= SAVE_VER)) {
      d.unlockedStage = clamp(Math.floor(Number(s.unlockedStage) || 1), 1, STAGES.length);
      d.stage = clamp(Math.floor(Number(s.stage) || 1), 1, d.unlockedStage);
      if (s.stats && typeof s.stats === 'object') {
        STAGES.forEach(function (stg) {
          var st0 = s.stats[stg.n];
          if (st0) {
            d.stats[stg.n].best = Math.max(0, Math.floor(Number(st0.best) || 0));
            d.stats[stg.n].clears = Math.max(0, Math.floor(Number(st0.clears) || 0));
          }
        });
      }
      d.runs = Math.max(0, Math.floor(Number(s.runs) || 0));
      d.day = Math.max(0, Math.floor(Number(s.day) || 0));
      d.totalKills = Math.max(0, Math.floor(Number(s.totalKills) || 0));
      d.escapes = Math.max(0, Math.floor(Number(s.escapes) || 0));
      if (s.weather === 'auto' || WEATHERS[s.weather]) d.weather = s.weather;
      d.bgm = s.bgm !== false;
      d.autoFire = s.autoFire !== false;
      if (PAINTS[s.paint]) d.paint = s.paint;
      migrateLooks(d, s);
      migratedSave = true;
      return d;
    }
    d.coins = Math.max(0, Math.floor(Number(s.coins) || 0));
    if (Array.isArray(s.owned)) {
      var owned = s.owned.filter(function (id) { return !!VEHICLES[id]; });
      /* 예전 세이브도 새 순차 트리에 맞게 앞 차량을 모두 채워 준다 (시작 차량 = 🚗 경차) */
      var maxI = -1;
      owned.forEach(function (id) { var ix = vehIdx(id); if (ix > maxI) maxI = ix; });
      for (var vi = 0; vi <= maxI; vi++) if (owned.indexOf(VEH_ORDER[vi]) < 0) owned.push(VEH_ORDER[vi]);
      if (owned.indexOf('compact') < 0) owned.unshift('compact');
      d.owned = owned;
    } else { d.owned = ['compact']; }
    if (VEHICLES[s.car] && d.owned.indexOf(s.car) >= 0) d.car = s.car;
    if (s.parts && typeof s.parts === 'object') {
      PARTS.forEach(function (p) {
        var lv = s.parts[p.id];
        /* 예전 '장갑/연료탱크' 하나였던 부품은 연료통·차체 장갑으로 나뉘어 이전된다 */
        if (lv === undefined && (p.id === 'fuel' || p.id === 'armor') && s.parts.armor !== undefined) lv = s.parts.armor;
        d.parts[p.id] = clamp(Math.floor(Number(lv) || 0), 0, PART_MAX);
      });
    }
    if (s.armorParts && typeof s.armorParts === 'object') {
      ARMOR_PARTS.forEach(function (p) { d.armorParts[p.id] = clamp(Math.floor(Number(s.armorParts[p.id]) || 0), 0, PART_MAX); });
    }
    if (PAINTS[s.paint]) d.paint = s.paint;
    migrateLooks(d, s);
    if (s.weapons && typeof s.weapons === 'object') {
      /* 옛 무기 id → 새 순차 트리 위치 (구형 1번 무기→범퍼 칼날, 소총→권총, 발칸→기관총) */
      var legacy = { slingshot: 'bumperblade', rifle: 'pistol', vulcan: 'gatling' };
      var bestW = -1, bestLvl = 1;
      Object.keys(s.weapons).forEach(function (oid) {
        var w = s.weapons[oid];
        if (!w || !w.owned) return;
        var nid = WEAPONS[oid] ? oid : (legacy[oid] || null);
        if (!nid) return;
        var ix = WEAPON_ORDER.indexOf(nid);
        var lv = clamp(Math.floor(Number(w.lvl) || 1), 1, weaponMaxLvl(nid));
        d.weapons[nid].owned = true;
        d.weapons[nid].lvl = Math.max(d.weapons[nid].lvl || 0, lv);
        if (ix > bestW) { bestW = ix; bestLvl = lv; }
      });
      if (bestW >= 0 && WEAPON_ORDER[bestW]) d.weapons[WEAPON_ORDER[bestW]].lvl = Math.max(d.weapons[WEAPON_ORDER[bestW]].lvl, bestLvl);
      if (s.weapon) {
        var eq = WEAPONS[s.weapon] ? s.weapon : (legacy[s.weapon] || null);
        if (eq && d.weapons[eq].owned) d.weapon = eq;
        else if (bestW >= 0) d.weapon = WEAPON_ORDER[bestW];
      } else if (bestW >= 0) d.weapon = WEAPON_ORDER[bestW];
    }
    if (s.weapon && WEAPONS[s.weapon] && d.weapons[s.weapon].owned) d.weapon = s.weapon;
    if (!d.weapon || !d.weapons[d.weapon] || !d.weapons[d.weapon].owned) d.weapon = 'bumperblade';
    d.autoFire = s.autoFire !== false;
    d.unlockedStage = clamp(Math.floor(Number(s.unlockedStage) || 1), 1, STAGES.length);
    d.stage = clamp(Math.floor(Number(s.stage) || 1), 1, d.unlockedStage);
    if (s.stats && typeof s.stats === 'object') {
      /* v3 세이브에 없던 4·5 스테이지 기록도 자동 보완한다 (세이브 초기화 없음) */
      STAGES.forEach(function (stg) {
        var st = s.stats[stg.n];
        if (st) {
          d.stats[stg.n].best = Math.max(0, Math.floor(Number(st.best) || 0));
          d.stats[stg.n].clears = Math.max(0, Math.floor(Number(st.clears) || 0));
        }
      });
    }
    d.runs = Math.max(0, Math.floor(Number(s.runs) || 0));
    d.day = Math.max(0, Math.floor(Number(s.day) || 0));
    d.totalKills = Math.max(0, Math.floor(Number(s.totalKills) || 0));
    d.escapes = Math.max(0, Math.floor(Number(s.escapes) || 0));
    if (s.weather === 'auto' || WEATHERS[s.weather]) d.weather = s.weather;
    d.bgm = s.bgm !== false;
    d.saveVer = SAVE_VER;
    return d;
  }
  function saveGame() {
    try { Arcade.storage.set(SAVE_KEY, save); } catch (e) {}
  }
  var save = loadSave();
  if (migratedSave) { migratedSave = false; saveGame(); }

  function bestOverall() {
    var b = 0;
    STAGES.forEach(function (st) { var r = save.stats[st.n]; if (r && r.best > b) b = r.best; });
    return b;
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

  /* ── 전체 주행 속도 계수: 2026-12-20 '조금 더 묵직하게' 요청으로 최고속도·가속·부스트 추진력을 22% 낮춤 ── */
  var SPEED_SCALE = 0.78;

  /* ── 차량 외형 확대: VEHICLES의 scale 배율을 물리 치수와 외형 렌더에 함께 적용한다.
        물리·렌더는 scaledVehicle()이 돌려주는 확대 차량(v.base = 원본 아트 차량)을 쓰고,
        아트 좌표로 그리는 함수들은 v.base(원본)를 받아 ctx.scale(k,k) 안에서 그린다. ── */
  var SHAPE_ROOF_Y = {
    compact: -33, sedan: -29, suv: -32, muscle: -25, super: -22, pickup: -28,
    truck: -39, bigtruck: -51, jeep: -32, apc: -24, tank: -22, buggy: -14,
    humvee: -40, schoolbus: -41, firetruck: -42, miltruck: -40, mlrs: -24, supertank: -26
  };
  function roofYOfArt(av) {
    var by = av.axleY + 5;
    var r = SHAPE_ROOF_Y[av.shape];
    return r == null ? (by - av.bodyH) : r;
  }
  function scaledVehicle(baseV) {
    var k = baseV.scale || 1;
    if (k === 1) return baseV;
    if (baseV._scaled) return baseV._scaled;
    var v = {};
    for (var key in baseV) if (Object.prototype.hasOwnProperty.call(baseV, key)) v[key] = baseV[key];
    v.len = baseV.len * k; v.wb = baseV.wb * k; v.wheelR = baseV.wheelR * k;
    v.axleY = baseV.axleY * k; v.restExt = baseV.restExt * k; v.bodyH = baseV.bodyH * k;
    v.hp = Math.round(baseV.hp * k);   /* 커지고 묵직해진 만큼 차체 내구도도 함께 상승 */
    v.scale = k; v.base = baseV; delete v._scaled;
    baseV._scaled = v;
    return v;
  }
  function armorRoofExtra(lv) { lv = clamp(Math.floor(lv || 0), 0, 5); return [0, 2, 4, 6, 9, 17][lv]; }
  /* 차량이 원점 위로 차지하는 아트 높이(루프·장갑·배기 스택·무기 포탑 최대) — 아트 단위 */
  /* ── 파츠 높이 계산(천장 여유 보장용): Lv.5 보닛 위 엔진 · Lv.5 뒷좌석 부스터 ── */
  var ENGINE_PEAKS = [0, 20, 24, 28, 36, 32];
  function engineScaleArt(v) { return clamp(v.len / 190, 0.66, 1.2); }
  function boosterScaleArt(v) { return clamp(v.len / 200, 0.62, 1.22); }
  function boosterDimsArt(v, lv) {
    var sB = boosterScaleArt(v);
    if (lv >= 4) {
      var rkH = clamp(v.bodyH * 0.22, 9, 18) * clamp(sB + 0.15, 0.78, 1.25);
      var rkL = (26 + lv * 3) * sB;
      var nR = lv >= 5 ? 2 : 1;
      return { h: nR * rkH + (nR - 1) * 2 + 1.5, len: rkL, rkH: rkH, rkL: rkL, n: nR };
    }
    var tkH = clamp(v.bodyH * 0.3, 10, 20) * clamp(sB + 0.15, 0.78, 1.3);
    var tkW = (18 + lv * 3) * sB;
    var nT = lv >= 3 ? 2 : 1;
    return { h: tkH + 1.5, len: nT * (tkW + 2), tkH: tkH, tkW: tkW, n: nT };
  }
  function vehicleArtTopArt(bv) {
    var ext = vehicleDrawExtent(bv);
    var top = ext.top;
    var s = bv.shape;
    var by = bv.axleY + 5, bt = by - bv.bodyH;
    if (s !== 'bike' && s !== 'scooter' && s !== 'moto') top = Math.max(top, -roofYOfArt(bv) + armorRoofExtra(5));
    var sc = clamp(bv.len / 170, 0.72, 1.45);
    top = Math.max(top, -(bt + 10 * sc - 30 * sc) + 8);          /* Lv.5 스택 배기 + 플래퍼 */
    var m = weaponMountBase(bv);
    top = Math.max(top, -m.y + 22);                               /* 앞좌석 지붕 위 무기 포탑 최대 */
    var em = ENGINE_MOUNT[s];
    if (em) {
      var sE = engineScaleArt(bv), ea = em.a || 0, eh = ENGINE_PEAKS[5] * sE, ehw = 27 * sE;
      var et = em.y + (-ehw) * Math.sin(ea) - eh * Math.cos(ea);
      top = Math.max(top, -et);                                   /* 보닛 위 노출 엔진 최대 */
    }
    var bm = BOOSTER_MOUNT[s];
    if (bm) {
      var bd = boosterDimsArt(bv, 5), btl = bm.t || 0;
      var bTopY = bm.y + (btl < 0 ? bd.len * Math.sin(btl) : 0) - bd.h * Math.cos(btl);
      top = Math.max(top, -bTopY);                                /* 뒷좌석 지붕 위 부스터 최대 */
    }
    return top;
  }
  function vehicleTopOf(v) {
    var k = v.base ? (v.scale || 1) : 1;
    return vehicleArtTopArt(v.base || v) * k;
  }
  function vehicleBottomOf(v) {
    var av = v.base || v;
    return (av.axleY + av.restExt + av.wheelR) * (v.base ? (v.scale || 1) : 1);
  }
  var CLEAR_MARGIN = 100;
  var TUNNEL_CEIL_OFF = 26;
  var MAX_VEH_LEN = (function () { var m = 0; for (var id in VEHICLES) { var bv = VEHICLES[id]; var l = bv.len * (bv.scale || 1); if (l > m) m = l; } return m; })();
  var MAX_VEH_HEIGHT = (function () { var m = 0; for (var id in VEHICLES) { var bv = VEHICLES[id]; var k = bv.scale || 1; var h = vehicleArtTopArt(bv) * k + (bv.axleY + bv.restExt + bv.wheelR) * k; if (h > m) m = h; } return m; })();
  var NEED_CLEAR = Math.ceil(MAX_VEH_HEIGHT + CLEAR_MARGIN);   /* 터널·고가 아랫길에 필요한 천장 여유 높이(px) */

  /* ── 현재 차량 + 부품 + 무기 실효 능력치 ────────────────────────── */
  function getStats(sv) {
    sv = sv || save;
    var v = scaledVehicle(VEHICLES[sv.car] || VEHICLES.compact);
    var p = sv.parts || {};
    var eng = p.engine || 0, gb = p.gearbox || 0, wh = p.wheels || 0, bo = p.boost || 0, fu = p.fuel || 0, ex = p.exhaust || 0, ar = p.armor || 0;
    var ap = sv.armorParts || { front: 0, side: 0, rear: 0 };
    var af = ap.front || 0, asd = ap.side || 0, arr = ap.rear || 0;
    var wdef = (sv.weapon && sv.weapons[sv.weapon] && sv.weapons[sv.weapon].owned) ? WEAPONS[sv.weapon] : null;
    var wlvl = wdef ? sv.weapons[sv.weapon].lvl : 0;
    return {
      v: v,
      maxSpeed: v.maxSpeed * SPEED_SCALE * (1 + 0.08 * eng + 0.03 * ex),
      accel: v.accel * SPEED_SCALE * (1 + 0.06 * eng + 0.12 * gb + 0.04 * ex),
      grip: v.grip * (1 + 0.10 * wh),
      hpMax: Math.round(v.hp * (1 + 0.22 * ar)),
      fuelMax: v.fuel * (1 + 0.16 * fu),
      burn: v.burn * 0.60,   /* 연료통을 스테이지당 2~3개·22%로 대폭 줄인 대신, 장거리(4~5) 완주가 가능하도록 연료 소모를 60%로 완화 */
      boostMax: v.boost * (1 + 0.25 * bo),
      boostAccel: 980 * SPEED_SCALE * (v.boostMul || 1) * (1 + 0.22 * bo),
      hitPower: v.hitPower * (1 + 0.04 * gb) * (1 + 0.10 * af),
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
      weaponAmmo: wdef ? (wdef.kind === 'melee' ? -1 : weaponAmmoMax(sv.weapon, wlvl)) : 0,
      weaponDmgMul: wdef ? wDmgMul(wdef, wlvl) : 1,
      weaponRateMul: wdef ? wRateMul(wdef, wlvl) : 1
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
      /* 확대된 대형 차량(탱크·슈퍼 탱크 등)이 터널 입구 구멍으로 빠짐없이 떨어질 수 있도록 구멍 폭을 최대 차량 길이보다 넓힌다 */
      if (gapLen < MAX_VEH_LEN + 130) gapLen = Math.round(MAX_VEH_LEN + 130);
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
      var tDepth = TUNNEL_CEIL_OFF + NEED_CLEAR;   /* 가장 큰 차량 + 장갑·포탑·배기까지 풀 장착해도 여유 있게 통과하는 터널 깊이 */
      var tFloor = base + tDepth;
      var tFlatEnd = z.gapX1 + 650;
      var tRampLen = Math.max(840, Math.round(tDepth * 4.2));
      var tEnd = tFlatEnd + tRampLen;
      z.t0 = tEnter; z.t1 = tEnd; z.floorY = tFloor; z.ceilY = base + TUNNEL_CEIL_OFF; z.tFlatEnd = tFlatEnd; z.exitX = tEnd; z.gapEndMain = z.gapX1 + 590; z.depth = tDepth; z.tRampLen = tRampLen;
      fillLayer(tunnelS, tEnter, tFlatEnd, tFloor, tFloor, false);
      fillLayer(tunnelS, tFlatEnd, tEnd, tFloor, base, true);
      /* 다음 블록과 겹치지 않도록 터널 출구(지상 합류) 뒤로 여유 구간을 둔다 */
      if (x < tEnd + 520) flat(tEnd + 520 - x, { nospawn: true });
      z.lampXs = [];
      for (var lx = tEnter + 130; lx < tFlatEnd - 30; lx += 200) z.lampXs.push(lx);
      blocks.push(z);
      /* 지하 좀비 · 장애물 · 코인 */
      var nz = 3 + stageIdx + (rng() < 0.5 ? 1 : 0) + (stageIdx >= 4 ? 2 : 0);
      for (var i = 0; i < nz; i++) {
        var zx = clamp(lerp(z.gapX0 - 40, tFlatEnd - 90, (i + 0.55) / nz) + (rng() - 0.5) * 50, tEnter + 200, tFlatEnd - 110);
        var zt1 = rng() < 0.22 ? 'runner' : 'walker';
        if (stageIdx >= 4 && rng() < 0.26) zt1 = 'brute';
        extraSpawns.push({ x: zx, layer: 1, type: zt1 });
      }
      obstacles.push({ x: lerp(z.gapX0, tFlatEnd, 0.40), layer: 1, kind: stageIdx >= 4 ? 'wreck' : 'crate' });
      obstacles.push({ x: lerp(z.gapX0, tFlatEnd, 0.70), layer: 1, kind: stageIdx >= 4 ? 'barricade' : 'drum' });
      obstacles.push({ x: lerp(z.gapX0, tFlatEnd, 0.90), layer: 1, kind: stageIdx >= 4 ? 'steel' : 'wire' });
      for (var ci = 0; ci < 7; ci++) {
        var cx = lerp(z.gapX0 + 30, tFlatEnd - 60, ci / 6);
        pickups.push({ x: cx, y: tFloor - 48 - Math.sin(ci * 1.3) * 7, kind: 'coin', val: 2, layer: 1, taken: false, ph: rng() * TAU });
      }
      rng();   /* (기존 지하 연료통 자리 — 본선 연료통 2~3개로 통합해 난수 순서 유지) */
      decors.push({ x: z.x0 - 170, kind: 'underpasssign', s: 0 });
      decors.push({ x: z.x0 - 70, kind: 'jumpsign', s: 0 });
    }

    /* ── 2층 이중다리(고가도로): 부스트 점프로 윗길 / 그냥 가면 아랫길 ── */
    function overpassBlock() {
      var base = cur;
      var rampLen = 180, rise = 70;
      var lipX = x + rampLen, lipY = base - rise;
      var deckH = 16 + NEED_CLEAR;   /* 아랫길(고가 아래) 천장 여유: 가장 큰 차량 풀 장착도 통과 */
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
      for (var i = 0; i < 10; i++) pickups.push({ x: deckX0 + 240 + i * 46, y: deckY - 46 - Math.sin(i * 1.2) * 8, kind: 'coin', val: 2, layer: 2, taken: false, ph: rng() * TAU });
      rng();   /* (기존 고가 위 연료통 자리 — 본선 연료통 2~3개로 통합) */
      for (var i2 = 0; i2 < 12; i2++) pickups.push({ x: deckX0 + 780 + i2 * 46, y: deckY - 46 - Math.sin(i2 * 1.4) * 8, kind: 'coin', val: 2, layer: 2, taken: false, ph: rng() * TAU });
      var dz = stageIdx >= 2 ? 2 : 1;
      for (var k = 0; k < dz; k++) extraSpawns.push({ x: deckX0 + deckLen * (0.34 + 0.38 * k), layer: 2, type: k === 0 ? 'walker' : 'runner' });
      /* 아랫길: 좀비 무리 + 부서지는 바리케이드 */
      var lowN = 6 + stageIdx * 2 + (stageIdx >= 4 ? 3 : 0);
      for (var u = 0; u < lowN; u++) {
        var ux = deckX0 + 90 + (deckX1 - deckX0 - 180) * ((u + 0.5) / lowN) + (rng() - 0.5) * 50;
        extraSpawns.push({ x: ux, layer: 0, type: pickZType() });
      }
      var obKinds = stageIdx >= 3 ? ['wire', 'wreck', 'barricade', 'crate', 'steel', 'drum'] : ['wire', 'crate', 'drum'];
      var obCount = 3 + stageIdx + (stageIdx >= 4 ? 2 : 0);
      for (var oi = 0; oi < obCount; oi++) {
        var ox = deckX0 + 180 + (deckX1 - deckX0 - 360) * (oi / Math.max(1, obCount - 1)) + (rng() - 0.5) * 50;
        obstacles.push({ x: ox, layer: 0, kind: obKinds[oi % obKinds.length] });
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
    var pat = meta.pat;
    var patI = 0, guard = 0;
    while (x < margin && guard++ < 400) {
      var tok = pat[patI % pat.length]; patI++;
      if (tok === 'hill') {
        var hl = 900 + rng() * 520;
        if (x + hl > margin) break;
        hill(hl, r1(meta.hill[0], meta.hill[1]));
      } else if (tok === 'horde') {
        var hlen = 900 + rng() * 380;
        if (x + hlen > margin) break;
        flat(hlen, { horde: 3 + bumpStage + Math.floor(rng() * 2) + (meta.hordeBonus || 0) });
      } else if (tok === 'bumps') {
        var bl = 660 + rng() * 280;
        if (x + bl > margin) break;
        bumps(bl, 15 + rng() * 10, 4 + Math.floor(rng() * 3));
      } else if (tok === 'climbD') {
        var ch = meta.climb ? r1(meta.climb[0], meta.climb[1]) : 205 + rng() * 22;
        var clen = 470 + rng() * 70, dlen = 420 + rng() * 120;
        if (x + clen + 420 + dlen > margin) break;
        climb(clen, ch);
        flat(380 + rng() * 160, {});
        descend(dlen, ch);
      } else if (tok === 'underpass') {
        if (x + 3500 > margin) break;
        underpassBlock();
      } else if (tok === 'overpass') {
        if (x + 2700 > margin) break;
        overpassBlock();
      } else {
        var kind = tok === 'gapB' ? 'bridge' : 'jump';
        var gl = kind === 'bridge' ? r1(meta.gap[1] - 10, meta.gap[1] + 20) : r1(meta.gap[0], meta.gap[1] - 10);
        var rl = 390 + rng() * 70, rise = r1(meta.rampRise[0], meta.rampRise[1]), drop = 18 + rng() * 30;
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
    var bossFracs = meta.bossFracs || [];
    function placeAlpha(frac) {
      var bx = START_X + frac * meta.goalM * PPM;
      var bestP = null, bestD = 1e9;
      for (var bj = 0; bj < parts.length; bj++) {
        var bp = parts[bj];
        if (bp.type !== 'flat' || bp.opt.safe || bp.opt.start || bp.opt.landing || bp.opt.nospawn || bp.opt.underDeck) continue;
        var bc = (bp.x0 + bp.x1) / 2, bd = Math.abs(bc - bx);
        if (bd < bestD && (bp.x1 - bp.x0) > 420) { bestD = bd; bestP = bp; }
      }
      if (bestP) spawns.push({ x: clamp(bx, bestP.x0 + 140, bestP.x1 - 140), type: 'alpha', layer: 0 });
    }
    for (var bi = 0; bi < bossFracs.length; bi++) placeAlpha(bossFracs[bi]);
    /* ── 거대 알파 좀비 떼: 스테이지별 meta.alphaPacks의 알파 무리 ── */
    var alphaPacks = meta.alphaPacks || [];
    for (var api = 0; api < alphaPacks.length; api++) {
      for (var apj = 0; apj < alphaPacks[api].length; apj++) placeAlpha(alphaPacks[api][apj]);
    }
    spawns.sort(function (a, b) { return a.x - b.x; });
    zombieSpawns = spawns;

    /* ── 일반 도로 부서지는 장애물 배치 ── */
    for (var op = 0; op < parts.length; op++) {
      var pp2 = parts[op];
      if (pp2.type !== 'flat' || pp2.opt.start || pp2.opt.safe || pp2.opt.landing || pp2.opt.underDeck || pp2.opt.nospawn) continue;
      if (pp2.x1 - pp2.x0 < 420 || pp2.x0 < START_X + 650 || pp2.x1 > goalX - 380) continue;
      var dense = 0.68 + (stageIdx >= 4 ? 0.14 : 0) + (stageIdx >= 5 ? 0.08 : 0);
      if (rng() < dense) {
        var ox2 = pp2.x0 + 160 + rng() * (pp2.x1 - pp2.x0 - 320);
        var ok = ['crate', 'drum', 'wire'];
        var hk = ['wreck', 'barricade', 'steel'];
        var hv = meta.heavy || 0;
        var pickOb = function () { return (hv > 0 && rng() < hv) ? hk[Math.floor(rng() * hk.length)] : ok[Math.floor(rng() * 3)]; };
        obstacles.push({ x: ox2, layer: 0, kind: pickOb() });
        if (rng() < 0.45 + (stageIdx >= 4 ? 0.2 : 0)) obstacles.push({ x: ox2 + 74 + rng() * 60, layer: 0, kind: pickOb() });
        if (stageIdx >= 5 && rng() < 0.24) obstacles.push({ x: ox2 + 150 + rng() * 50, layer: 0, kind: pickOb() });
        if (stageIdx >= 4 && rng() < 0.35) obstacles.push({ x: ox2 - 70 - rng() * 50, layer: 0, kind: pickOb() });
      }
    }

    /* ── 픽업(코인·연료·광물) ── */
    function addCoinRow(cx, cy, cnt) {
      for (var i = 0; i < cnt; i++) pickups.push({ x: cx + i * 40, y: cy - 44 - (Math.sin(i * 1.4) * 8), kind: 'coin', val: 1, taken: false, ph: rng() * TAU, layer: 0 });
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
          pickups.push({ x: gx, y: gyAt(gx) - 46, kind: 'gem', val: 12, taken: false, ph: rng() * TAU, layer: 0 });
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
            pickups.push({ x: cxp, y: cyp, kind: 'coin', val: 1, taken: false, ph: rng() * TAU, layer: 0 });
          }
        }
      }
    }
    /* 연료통(빨간 제리캔): 스테이지당 2~3개만 드문드문 — 최대 연료의 22% 회복 */
    var fuelFracs = meta.fuelFracs;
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
        pickups.push({ x: fpx, y: gyAt(fpx) - 40, kind: 'fuel', val: 0.22, taken: false, ph: rng() * TAU, layer: 0 });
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
  var SAVE_OVERRIDE = null;   /* 정비소 미리보기·썸네일 렌더 중에만 쓰는 임시 세이브 뷰 */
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
    pickups: [], cam: { x: 0, y: 0, shake: 0, zoom: 1, shakeDX: 0, shakeDY: 0, shakeD: 0 },
    hitStop: 0, combo: 0, comboT: 0, comboBest: 0, comboPop: 0, skids: [],
    time: 0, lastTs: 0, rafId: 0,
    bannerTimer: 0, resetArmAt: 0, hudT: 0,
    activeTab: 'garage', preview: null, turretAng: 0, aimWorld: 0, fireFlash: 0, flameOn: false, spawnBanner: 0,
    bossRef: null, showBossBar: false,
    weatherId: 'day', obstacles: [], lightFlash: 0, lightT: 2.5, beatBest: false, ammoEmptyShown: false,
    autoShopTimer: 0, lastRun: null, endingActive: false, endingPending: null, endDelay: 0, endFxT: 0
  };

  var keys = { gas: false, brake: false, boost: false, fire: false, jump: false };
  var touch = { gas: false, brake: false, boost: false, fire: false, jump: false };
  function inputOn(k) { return !!(keys[k] || touch[k]); }

  var els = {};

  /* ── DOM 구성 ───────────────────────────────────────────────────── */
  function buildDom(root) {
    root.innerHTML =
      '<div class="game-shell">' +
        '<div class="game-head">' +
          '<div>' +
            '<h1>🧟 동구 좀비 로드</h1>' +
            '<p class="sub">경차에서 탱크까지! 정비소에서 차량·엔진·미션·바퀴·부스터·연료·장갑·무기를 업그레이드해 좀비 군단을 뚫고 안전지대까지!</p>' +
          '</div>' +
          '<div class="hud">' +
            '<div class="pill hot"><span class="lbl">거리</span><span class="val" id="zr-dist">0m</span></div>' +
            '<div class="pill"><span class="lbl">연료</span><span class="val" id="zr-fuel">100%</span></div>' +
            '<div class="pill"><span class="lbl">내구도</span><span class="val" id="zr-hp">100%</span></div>' +
            '<div class="pill"><span class="lbl">코인</span><span class="val" id="zr-coins">0</span></div>' +
            '<div class="pill"><span class="lbl">처치</span><span class="val" id="zr-kills">0</span></div>' +
          '</div>' +
        '</div>' +
        '<div class="zr-root is-garage" id="zr-root">' +
          '<div class="zr-stage-wrap" id="zr-wrap">' +
            '<canvas class="zr-canvas" id="zr-canvas" width="960" height="540" role="img" aria-label="동구 좀비 로드 게임 화면"></canvas>' +
            '<div class="zr-banner" id="zr-banner" aria-live="polite"></div>' +
            '<div class="zr-wxbadge" id="zr-wx"><span id="zr-wx-i">☀️</span><b id="zr-wx-n">황폐한 낮</b></div>' +
            '<div class="zr-gprev" id="zr-gprev" hidden>👀 미리보기</div>' +
            '<div class="zr-gtop" id="zr-gtop">' +
              '<span class="zr-gtitle">🔧 동구 정비소</span>' +
              '<span class="zr-gday" id="zr-gday">📅 DAY 1</span>' +
              '<span class="zr-gcar" id="zr-gcar">🚗 경차</span>' +
              '<span class="zr-glast" id="zr-glast" hidden></span>' +
              '<span class="zr-gpause" id="zr-gpause">⏸ 일시정지 중 — ▶ 계속 출발!</span>' +
              '<div class="zr-stages" id="zr-stages"></div>' +
              '<span class="zr-wallet" id="zr-wallet">🪙 0</span>' +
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
                  '<button class="btn" id="zr-rnext" type="button" hidden>▶ 다음 스테이지</button>' +
                  '<button class="btn primary" id="zr-rgarage" type="button">🔧 정비소(창고)로 가기</button>' +
                  '<button class="btn" id="zr-ragain" type="button">🔁 계속 도전</button>' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<div class="zr-ending" id="zr-ending" role="dialog" aria-modal="true" aria-label="좀비 아포칼립스 생존 탈출 엔딩">' +
              '<div class="zr-confetti" id="zr-confetti" aria-hidden="true"></div>' +
              '<div class="zr-ending-card">' +
                '<div class="zr-end-top">🏆 FINAL STAGE ' + STAGES.length + ' CLEAR · 탈출 성공</div>' +
                '<div class="zr-end-heli" aria-hidden="true">🚁</div>' +
                '<h2>🚁 좀비 아포칼립스 생존 탈출 성공!!</h2>' +
                '<p class="zr-end-msg">마지막 군사 대피소에서 <b>구조 헬기</b>에 올라탔습니다. 폐허가 된 세상을 등지고 새로운 삶을 향해 날아오릅니다!</p>' +
                '<div class="zr-end-grid">' +
                  '<div><span>📅 총 생존 일수</span><b id="zr-end-day">DAY 0</b></div>' +
                  '<div><span>💀 총 처치 좀비</span><b id="zr-end-kills">0마리</b></div>' +
                  '<div><span>🚗 최종 보유 차량</span><b id="zr-end-car">경차</b></div>' +
                  '<div><span>🏁 최고 기록</span><b id="zr-end-best">0m</b></div>' +
                '</div>' +
                '<div class="zr-end-run" id="zr-end-run"></div>' +
                '<div class="zr-end-actions">' +
                  '<button type="button" class="btn primary zr-endbtn" id="zr-end-new">🔄 처음부터 새 도전</button>' +
                  '<button type="button" class="btn zr-endbtn" id="zr-end-garage">🔧 정비소에서 자유 주행</button>' +
                '</div>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="zr-gsheet" id="zr-gsheet">' +
            '<div class="zr-tabs" id="zr-tabs">' +
              '<div class="zr-tabgrid" id="zr-tabgrid">' +
                '<button type="button" class="zr-tab is-active" data-tab="garage">🚗 차량</button>' +
                '<button type="button" class="zr-tab" data-tab="engine">⚙️ 엔진</button>' +
                '<button type="button" class="zr-tab" data-tab="gearbox">🔧 미션</button>' +
                '<button type="button" class="zr-tab" data-tab="wheels">🛞 바퀴</button>' +
                '<button type="button" class="zr-tab" data-tab="boost">🔥 부스터</button>' +
                '<button type="button" class="zr-tab" data-tab="fuel">⛽ 연료</button>' +
                '<button type="button" class="zr-tab" data-tab="armor">🛡️ 장갑</button>' +
                '<button type="button" class="zr-tab" data-tab="exhaust">💨 배기관</button>' +
                '<button type="button" class="zr-tab" data-tab="weapon">🔫 무기</button>' +
                '<button type="button" class="zr-tab" data-tab="livery">🎨 꾸미기</button>' +
              '</div>' +
              '<button class="btn primary zr-go" id="zr-go" type="button">▶ 출발!</button>' +
            '</div>' +
            '<div class="zr-tabbody" id="zr-tabbody"></div>' +
            '<p class="zr-hint" id="zr-hint">정비소에서 강화한 뒤 <b>▶ 출발!</b>을 누르세요!</p>' +
          '</div>' +
          '<div class="zr-bottom" id="zr-bottom">' +
            '<div class="zr-touch" id="zr-touch">' +
              '<button class="btn zr-tbtn zr-brake" type="button" data-act="brake" aria-label="브레이크 (←/A)"><span class="zr-tl">◀ 브레이크</span><span class="zr-tk">←/A</span></button>' +
              '<button class="btn primary zr-tbtn zr-gas" type="button" data-act="gas" aria-label="가속 (→/D)"><span class="zr-tl">▶ 가속</span><span class="zr-tk">→/D</span></button>' +
              '<button class="btn zr-tbtn zr-jump" type="button" id="zr-jumpbtn" data-act="jump" aria-label="점프 (↑/W)"><span class="zr-tl">⬆️ 점프</span><span class="zr-tk">↑/W</span></button>' +
              '<button class="btn zr-tbtn zr-boost" type="button" data-act="boost" aria-label="부스터 (Space)"><span class="zr-tl">⚡ 부스터</span><span class="zr-tk">Space</span></button>' +
              '<button class="btn zr-tbtn zr-fire" type="button" id="zr-firebtn" data-act="fire" aria-label="사격 (F)"><span class="zr-tl">🔫 사격</span><span class="zr-tk" id="zr-firek">F</span></button>' +
              '<button class="btn zr-tbtn zr-shop" type="button" id="zr-shopbtn" aria-label="상점·정비소 (G)"><span class="zr-tl">🏪 상점</span><span class="zr-tk">G</span></button>' +
            '</div>' +
            '<div class="zr-perf" id="zr-perf"></div>' +
          '</div>' +
        '</div>' +
      '</div>';

    els.root = root.querySelector('#zr-root');
    els.wrap = root.querySelector('#zr-wrap');
    els.canvas = root.querySelector('#zr-canvas');
    els.ctx = els.canvas.getContext('2d');
    els.banner = root.querySelector('#zr-banner');
    els.wx = root.querySelector('#zr-wx');
    els.wxi = root.querySelector('#zr-wx-i');
    els.wxn = root.querySelector('#zr-wx-n');
    els.gprev = root.querySelector('#zr-gprev');
    els.gcar = root.querySelector('#zr-gcar');
    els.gday = root.querySelector('#zr-gday');
    els.glast = root.querySelector('#zr-glast');
    els.rday = root.querySelector('#zr-rday');
    els.firebtn = root.querySelector('#zr-firebtn');
    els.firekey = root.querySelector('#zr-firek');
    els.touch = root.querySelector('#zr-touch');
    els.shopbtn = root.querySelector('#zr-shopbtn');
    els.result = root.querySelector('#zr-result');
    els.rcard = root.querySelector('#zr-rcard');
    els.rtitle = root.querySelector('#zr-rtitle');
    els.rsub = root.querySelector('#zr-rsub');
    els.rdist = root.querySelector('#zr-rdist');
    els.rkills = root.querySelector('#zr-rkills');
    els.rcoins = root.querySelector('#zr-rcoins');
    els.rbonus = root.querySelector('#zr-rbonus');
    els.newrec = root.querySelector('#zr-newrec');
    els.ending = root.querySelector('#zr-ending');
    els.confetti = root.querySelector('#zr-confetti');
    els.endDay = root.querySelector('#zr-end-day');
    els.endKills = root.querySelector('#zr-end-kills');
    els.endCar = root.querySelector('#zr-end-car');
    els.endBest = root.querySelector('#zr-end-best');
    els.endRun = root.querySelector('#zr-end-run');
    els.endNew = root.querySelector('#zr-end-new');
    els.endGarage = root.querySelector('#zr-end-garage');
    els.ragain = root.querySelector('#zr-ragain');
    els.rnext = root.querySelector('#zr-rnext');
    els.rgarage = root.querySelector('#zr-rgarage');
    els.stages = root.querySelector('#zr-stages');
    els.wallet = root.querySelector('#zr-wallet');
    els.go = root.querySelector('#zr-go');
    els.tabs = root.querySelector('#zr-tabs');
    els.tabbody = root.querySelector('#zr-tabbody');
    els.hint = root.querySelector('#zr-hint');
    els.gsheet = root.querySelector('#zr-gsheet');
    els.bottom = root.querySelector('#zr-bottom');
    els.perf = root.querySelector('#zr-perf');
    els.gcar = root.querySelector('#zr-gcar');
    els.gday = root.querySelector('#zr-gday');
    els.glast = root.querySelector('#zr-glast');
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
    var rec = save.stats[st.n] || { best: 0, clears: 0 };
    var best = rec.best || 0;
    var cleared = (rec.clears || 0) > 0;
    var label = unlocked ? ('스테이지 ' + st.n + '<br>' + fmtNum(st.goalM) + 'm' + (cleared ? ' ✓' : '') + (st.final ? ' 🚁' : '')) : ('🔒 스테이지 ' + st.n);
    var tip = unlocked ? ((st.name ? st.name + ' · ' : '') + '최고 ' + fmtNum(best) + 'm' + (cleared ? ' · 클리어 ' + rec.clears + '회' : '')) : (st.name ? st.name + ' — ' : '') + '이전 스테이지를 클리어하면 열립니다';
    return '<button type="button" class="zr-stagebtn' + (active ? ' is-active' : '') + (st.final ? ' is-final' : '') + '" data-stage="' + st.n + '"' +
      (unlocked ? '' : ' disabled') + ' title="' + tip + '">' + label + '</button>';
  }

  function statBar(label, val, max, cls, text) {
    var pct = clamp(Math.round(val / max * 100), 0, 100);
    return '<div class="zr-stat"><span>' + label + '<b>' + text + '</b></span><div class="zr-bar ' + (cls || '') + '"><i style="width:' + pct + '%"></i></div></div>';
  }

  function weaponPower(st) {
    var w = st.weapon; if (!w) return 0;
    var d = w.dmg * st.weaponDmgMul * (w.pellets || 1);
    return Math.round(d * (w.rate || 1) * st.weaponRateMul);
  }

  function coinsNeed(cost) { return Math.max(0, Math.round(cost || 0) - save.coins); }
  function shortText(cost) { return '🪙 ' + fmtNum(coinsNeed(cost)) + ' 코인이 더 필요해요 (주행해서 모으기!)'; }

  /* ── 업그레이드 카드용 짧은 스탯 배지: 레벨별 누적 효과 (Lv.0 = 기본, Lv.N = 1레벨 효과 × N) ── */
  function partGainText(id, isArmor, t) {
    var L = t == null ? 0 : Math.max(0, Math.floor(t));
    if (L <= 0) return '기본';
    if (id === 'armor') return '내구+' + (22 * L) + ' · 방어+' + (5 * L);
    if (isArmor) {
      if (id === 'front') return '방어+' + (15 * L) + ' · 돌파+' + (10 * L);
      return '방어+' + (15 * L) + ' · 내구+' + (45 * L);
    }
    if (id === 'engine') return '스피드+' + (8 * L) + ' · 가속+' + (6 * L);
    if (id === 'gearbox') return '가속+' + (12 * L) + ' · 돌파+' + (4 * L);
    if (id === 'wheels') return '접지+' + (10 * L) + ' · 충격-' + (8 * L);
    if (id === 'boost') return '부스터+' + (25 * L) + ' · 점프+' + (22 * L);
    if (id === 'fuel') return '연료+' + (16 * L);
    if (id === 'exhaust') return '스피드+' + (3 * L) + ' · 가속+' + (4 * L);
    return '';
  }
  function liveryCardHtml(kind, id) {
    var isPaint = kind === 'paint';
    var def = isPaint ? PAINTS[id] : DECALS[id];
    var list = isPaint ? save.paints : save.decals;
    var eqId = isPaint ? save.paint : save.decal;
    var owned = list.indexOf(id) >= 0, eq = eqId === id;
    var cost = def.cost || 0;
    var cls = 'zr-livcard' + (eq ? ' is-eq' : '') + (owned && !eq ? ' is-owned' : '') + (!owned ? ' is-locked' : '') + (isPreviewing(kind, id) ? ' is-view' : '');
    var tagTxt = eq ? '장착 중 ✓' : (owned ? '보유' : (cost <= 0 ? '무료' : '🪙 ' + fmtNum(cost)));
    var act = isPaint ? 'paint' : 'decal';
    var maybeBig = (cost <= 0 || owned) ? '' : (save.coins < cost ? '<span class="zr-tc-tag is-nocoin">🪙 ' + fmtNum(cost - save.coins) + ' 더 필요</span>' : '<span class="zr-tc-tag is-buy">구매 가능 ✓</span>');
    var foot;
    if (eq) foot = '<button type="button" class="zr-buy on" disabled>장착 중 ✓</button>';
    else if (owned) foot = '<button type="button" class="zr-buy" data-action="' + act + '" data-id="' + id + '">장착하기</button>';
    else foot = '<button type="button" class="zr-buy" data-action="' + act + '" data-id="' + id + '">' + (cost <= 0 ? '무료 장착' : '🪙 ' + fmtNum(cost) + ' 구매·장착') + '</button>' + maybeBig;
    var deco = isPaint ? '' : '<span class="zr-gain zr-gain-deco">꾸미기</span>';
    return '<div class="' + cls + '" data-liv="' + kind + ':' + id + '">' +
      '<button type="button" class="zr-livtop" data-action="' + act + '" data-id="' + id + '" title="누르면 구매·장착">' +
        '<canvas class="zr-thumb" data-tk="' + kind + '" data-ti="' + id + '" width="224" height="104" aria-hidden="true"></canvas>' +
      '</button>' +
      '<div class="zr-livmeta"><b>' + def.name + '</b>' + deco + '<span class="zr-tc-lv">' + tagTxt + '</span></div>' +
      '<div class="zr-livfoot">' + foot + '</div>' +
    '</div>';
  }

  function carCardHtml(carId, idx) {
    var v = VEHICLES[carId];
    var owned = save.owned.indexOf(carId) >= 0;
    var sel = save.car === carId;
    var cls = 'zr-car' + (sel ? ' is-sel' : '') + (owned ? ' is-owned' : '') + (!owned ? ' is-locked' : '') + (!owned ? ' is-next' : '') + (isPreviewing('car', carId) ? ' is-view' : '');
    var tag;
    if (sel) tag = '선택 중';
    else if (owned) tag = '보유';
    else tag = '🪙 ' + fmtNum(v.cost);
    var tip = sel ? '선택 중' : (owned ? '누르면 이 차량으로 장착' : '누르면 해금·장착');
    return '<button type="button" class="' + cls + '" data-action="carClick" data-id="' + carId + '" title="' + tip + '">' +
      '<span class="zr-ce has-thumb">' + thumbHtml('car', carId) + '</span>' +
      '<span class="zr-ci"><b>' + v.name + '</b></span>' +
      '<span class="zr-ct">' + tag + '</span>' +
    '</button>';
  }

  function renderGarageTab() {
    var html = '<div class="zr-sect"><div class="zr-secttitle"><span>🚗 차량</span><small>경차 → 슈퍼 탱크 18종</small></div><div class="zr-carlist">';
    VEH_ORDER.forEach(function (id, i) { html += carCardHtml(id, i); });
    html += '</div></div>';
    html += '<div class="zr-sect"><div class="zr-secttitle"><span>🌤️ 시간대 · 날씨</span><small>' + (save.weather === 'auto' ? '자동 순환 (Day마다 낮→밤→눈→비)' : '고정 선택') + '</small></div><div class="zr-wxbtns">' +
      '<button type="button" class="zr-wxbtn' + (save.weather === 'auto' ? ' is-active' : '') + '" data-action="setWeather" data-id="auto">🔄 자동</button>';
    WEATHER_ORDER.forEach(function (wid) {
      var w = WEATHERS[wid];
      html += '<button type="button" class="zr-wxbtn' + (save.weather === wid ? ' is-active' : '') + '" data-action="setWeather" data-id="' + wid + '" title="' + w.name + '">' + w.icon + ' ' + w.short + '</button>';
    });
    html += '</div>' +
      '<button type="button" class="zr-toggle' + (save.bgm ? ' on' : '') + '" data-action="toggleBgm">🎵 배경음악(BGM): ' + (save.bgm ? 'ON' : 'OFF') + '</button></div>';
    html += '<button type="button" class="zr-reset" data-action="reset">' + (Date.now() - S.resetArmAt < 3500 ? '⚠ 한 번 더 누르면 전체 초기화!' : '🔄 새 게임 (진행 초기화)') + '</button>';
    return html;
  }

  function renderLiveryTab() {
    var html = '<div class="zr-sect"><div class="zr-secttitle"><span>🎨 차량 도색 상점</span><small>' + PAINTS[save.paint].name + ' 장착 중 · ' + save.paints.length + '/' + PAINT_ORDER.length + ' 보유</small></div><div class="zr-livlist">';
    PAINT_ORDER.forEach(function (pid) { html += liveryCardHtml('paint', pid); });
    html += '</div></div>';
    html += '<div class="zr-sect"><div class="zr-secttitle"><span>✨ 차량 문양(데칼) 상점</span><small>' + DECALS[save.decal].name + ' 장착 중 · ' + save.decals.length + '/' + DECAL_ORDER.length + ' 보유</small></div><div class="zr-livlist">';
    DECAL_ORDER.forEach(function (did) { html += liveryCardHtml('decal', did); });
    html += '</div></div>';
    return html;
  }

  /* ── 부품·장갑 단계별 아이템 카드 (싼 것 Lv.0 → 비싼 것 Lv.5 나란히 비교) ── */
  function partTierCardHtml(p, t, isArmor) {
    var store = isArmor ? (save.armorParts || {}) : save.parts;
    var lvl = store[p.id] || 0;
    var tiers = (isArmor ? ARMOR_TIERS : PART_TIERS)[p.id] || [];
    var T = tiers[t] || { icon: p.icon, name: p.name, desc: p.desc || '' };
    var owned = t <= lvl, sel = t === lvl, next = t === lvl + 1;
    var cost = t === 0 ? 0 : (isArmor ? ARMOR_COSTS[t - 1] : PART_COSTS[t - 1]);
    var armorLook = isArmor || p.id === 'armor';
    var kind = isArmor ? 'armor' : 'part';
    var buyAct = isArmor ? 'buyArmor' : 'buyPart';
    var cls = 'zr-tcard' + (sel ? ' is-sel' : '') + (owned && !sel ? ' is-owned' : '') + ((next || t > lvl) ? ' is-next' : '') + (isPreviewing(kind, p.id, t) ? ' is-view' : '');
    var foot;
    if (sel) {
      foot = '<button type="button" class="zr-buy on" disabled>' + (armorLook && t === 0 ? '미장착 (기본)' : '장착 중 ✓') + '</button>';
    } else if (owned) {
      foot = '<span class="zr-tc-tag is-owned">보유 ✓ Lv.' + t + '</span>';
    } else {
      /* 선행 잠금 없음: 카드를 누르면 원하는 단계를 바로 구매·장착 */
      var buyTxt = (t === 1 ? 'Lv.1 장착' : 'Lv.' + t + ' 업그레이드');
      foot = '<button type="button" class="zr-buy" data-action="' + buyAct + '" data-id="' + p.id + '" data-tier="' + t + '">' + buyTxt + ' · 🪙 ' + fmtNum(cost) + '</button>';
      if (save.coins < cost) foot += '<span class="zr-tc-tag is-nocoin">🪙 ' + fmtNum(cost - save.coins) + ' 더 필요</span>';
      else foot += '<span class="zr-tc-tag is-buy">구매 가능 ✓</span>';
    }
    var tip = sel ? '장착 중' : (owned ? '보유 ✓ Lv.' + t : (t === 1 ? '누르면 Lv.1 장착' : '누르면 Lv.' + t + ' 업그레이드'));
    return '<div class="' + cls + '" data-id="' + p.id + '" data-tier="' + t + '" data-kind="' + kind + '">' +
      '<button type="button" class="zr-tcard-top" data-action="' + buyAct + '" data-id="' + p.id + '" data-tier="' + t + '" title="' + tip + '">' +
        '<span class="zr-tc-ic has-thumb">' + thumbHtml(isArmor ? 'armor' : 'part', p.id, t) + '</span>' +
        '<span class="zr-tc-tx"><b>' + T.name + '</b>' + (partGainText(p.id, armorLook, t) ? '<span class="zr-gain">' + partGainText(p.id, armorLook, t) + '</span>' : '') + '</span>' +
        '<span class="zr-tc-lv">Lv.' + t + '</span>' +
      '</button>' +
      '<div class="zr-tc-foot">' + foot + '</div>' +
    '</div>';
  }

  function tierSectHtml(p, isArmor, small, startTier) {
    var tiers = (isArmor ? ARMOR_TIERS : PART_TIERS)[p.id] || [];
    var from = startTier == null ? 0 : startTier;
    var html = '<div class="zr-sect"><div class="zr-secttitle"><span>' + p.icon + ' ' + p.name + '</span><small>' + small + '</small></div><div class="zr-tlist">';
    for (var t = from; t < tiers.length; t++) html += partTierCardHtml(p, t, isArmor);
    html += '</div></div>';
    return html;
  }

  function renderPartTab(partId) {
    var p = partById(partId) || PARTS[0];
    return tierSectHtml(p, false, 'Lv.0 → Lv.' + PART_MAX, 0);
  }

  function renderArmorTab() {
    var bodyP = partById('armor');
    var ap = save.armorParts || { front: 0, side: 0, rear: 0 };
    var html = tierSectHtml(bodyP, false, 'Lv.0 → Lv.' + PART_MAX, 0);
    ARMOR_PARTS.forEach(function (p) {
      var lv = ap[p.id] || 0;
      html += tierSectHtml(p, true, lv <= 0 ? '미장착' : ('Lv.' + lv + ' 장착 중'), 1);
    });
    return html;
  }

  /* ── 무기 카드 배지: 각 무기의 실제 피해·연사(보유 무기는 현재 레벨, 미보유는 Lv.1 기준) ── */
  function weaponGainText(wid, lvl) {
    var w = WEAPONS[wid]; if (!w) return '';
    var l = Math.max(1, Math.floor(lvl || 1));
    function rateTxt(r) { return (r >= 10 ? String(Math.round(r)) : r.toFixed(1)) + '/s'; }
    var dm = Math.round(w.dmg * wDmgMul(w, l));
    var rm = w.rate > 0 ? rateTxt(w.rate * wRateMul(w, l)) : '';
    if (w.kind === 'flame') return '화력 ' + dm + '/s · 사거리 ' + Math.round(w.range);
    if (w.kind === 'laser') return '화력 ' + dm + '/s · 관통';
    if (w.kind === 'melee') return '화력 ' + dm + ' · 연사 ' + rm;
    if (w.pellets) return '화력 ' + dm + '×' + w.pellets + ' · 연사 ' + rm;
    return '화력 ' + dm + (rm ? ' · 연사 ' + rm : '');
  }

  /* 무기 카드: 카드를 누르면 바로 해금·장착(또는 다음 레벨 강화), 아래 버튼으로도 같은 동작을 한 번에 처리 */
  function weaponCardHtml(wid, idx) {
    var w = WEAPONS[wid], ws = save.weapons[wid];
    var owned = ws.owned, eq = save.weapon === wid && owned;
    var unlocked = weaponUnlocked(wid);
    var maxLvl = weaponMaxLvl(wid);
    var maxed = owned && ws.lvl >= maxLvl;
    var cls = 'zr-tcard' + (eq ? ' is-sel' : '') + (owned && !eq ? ' is-owned' : '') + (!owned ? ' is-next' : '') + (isPreviewing('weapon', wid) ? ' is-view' : '');
    var foot, tip;
    if (!owned) {
      if (!unlocked) {
        foot = '<span class="zr-dnote">🔒 이전 무기 먼저</span>';
        tip = '이전 무기를 먼저 해금하면 열려요';
      } else {
        foot = '<button type="button" class="zr-buy" data-action="buyWeapon" data-id="' + wid + '">🪙 ' + fmtNum(w.cost) + ' 해금·장착</button>';
        if (save.coins < w.cost) foot += '<span class="zr-tc-tag is-nocoin">🪙 ' + fmtNum(w.cost - save.coins) + ' 더 필요</span>';
        else foot += '<span class="zr-tc-tag is-buy">구매 가능 ✓</span>';
        tip = '누르면 해금·장착';
      }
    } else {
      if (eq) foot = '<button type="button" class="zr-buy on" disabled>장착 중 ✓</button>';
      else foot = '<button type="button" class="zr-buy" data-action="eqWeapon" data-id="' + wid + '">장착하기</button>';
      if (maxed) {
        foot += '<button type="button" class="zr-buy on" disabled>MAX 강화 완료</button>';
        tip = eq ? '장착 중 · 최고 레벨' : '누르면 장착';
      } else {
        var uc = weaponUpgradeCost(wid, ws.lvl + 1);
        foot += '<button type="button" class="zr-buy" data-action="upWeapon" data-id="' + wid + '">Lv.' + (ws.lvl + 1) + ' 강화 · 🪙 ' + fmtNum(uc) + '</button>';
        if (save.coins < uc) foot += '<span class="zr-tc-tag is-nocoin">🪙 ' + fmtNum(uc - save.coins) + ' 더 필요</span>';
        else foot += '<span class="zr-tc-tag is-buy">강화 가능 ✓</span>';
        tip = eq ? ('누르면 Lv.' + (ws.lvl + 1) + ' 강화') : '누르면 장착';
      }
    }
    var lvTxt = owned ? ('Lv.' + ws.lvl) : 'Lv.1';
    return '<div class="' + cls + '" data-id="' + wid + '" data-kind="weapon">' +
      '<button type="button" class="zr-tcard-top" data-action="weaponClick" data-id="' + wid + '" title="' + tip + '">' +
        '<span class="zr-tc-ic has-thumb">' + thumbHtml('weapon', wid) + '</span>' +
        '<span class="zr-tc-tx"><b>' + w.name + '</b><span class="zr-gain">' + weaponGainText(wid, owned ? ws.lvl : 1) + '</span></span>' +
        '<span class="zr-tc-lv">' + lvTxt + '</span>' +
      '</button>' +
      '<div class="zr-tc-foot">' + foot + '</div>' +
    '</div>';
  }

  function renderWeaponTab() {
    var html = '<div class="zr-sect"><div class="zr-secttitle"><span>🔫 무기</span><small>범퍼 칼날 → 레이저 9종</small></div>';
    html += '<div class="zr-tlist">';
    WEAPON_ORDER.forEach(function (wid, i) { html += weaponCardHtml(wid, i); });
    html += '</div></div>';
    html += '<div class="zr-sect"><button type="button" class="zr-toggle' + (save.autoFire ? ' on' : '') + '" data-action="toggleAuto">🎯 자동 사격: ' + (save.autoFire ? 'ON' : 'OFF') + '</button></div>';
    return html;
  }

  function renderPerf() {
    if (!els.perf) return;
    var st = getStats();
    var wpow = weaponPower(st);
    els.perf.innerHTML =
      statBar('최고속도', st.maxSpeed, 1400, 'b2', Math.round(st.maxSpeed / 10) + 'km/h') +
      statBar('가속', st.accel, 1400, 'b1', Math.round(st.accel)) +
      statBar('연료', st.fuelMax, 230, 'b3', Math.round(st.fuelMax)) +
      statBar('내구도', st.hpMax, 700, 'b4', st.hpMax) +
      statBar('무기 화력', wpow, 500, 'b3', wpow ? fmtNum(wpow) : '없음') +
      statBar('부스터', st.boostMax, 150, 'b2', Math.round(st.boostMax));
  }

  function renderPanel() {
    if (!els.stages) return;
    S.activeTab = normTab(S.activeTab);
    S.stats = getStats();
    var garageOn = S.mode === 'garage' || (S.mode === 'running' && S.shopPaused);
    var paused = S.mode === 'running' && S.shopPaused;
    if (els.root) els.root.classList.toggle('is-garage', garageOn);
    if (els.root) els.root.classList.toggle('is-paused', !!paused);
    els.stages.innerHTML = STAGES.map(stageBtnHtml).join('');
    if (els.wallet) els.wallet.textContent = '🪙 ' + fmtNum(save.coins);
    Array.prototype.forEach.call(els.tabs.querySelectorAll('.zr-tab'), function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-tab') === S.activeTab);
    });
    if (S.activeTab === 'garage') els.tabbody.innerHTML = renderGarageTab();
    else if (S.activeTab === 'weapon') els.tabbody.innerHTML = renderWeaponTab();
    else if (S.activeTab === 'armor') els.tabbody.innerHTML = renderArmorTab();
    else if (S.activeTab === 'livery') els.tabbody.innerHTML = renderLiveryTab();
    else els.tabbody.innerHTML = renderPartTab(S.activeTab);
    if (els.go) els.go.textContent = paused ? '▶ 계속 출발!' : '▶ 출발!';
    if (els.gprev) {
      var pvNow = previewSave();
      els.gprev.hidden = !pvNow;
      els.gprev.textContent = pvNow ? previewBadgeText() : '';
    }
    if (els.gcar) { var gv = VEHICLES[save.car] || VEHICLES.compact; els.gcar.textContent = gv.emoji + ' ' + gv.name; }
    if (els.gday) els.gday.textContent = '📅 DAY ' + ((save.day || 0) + 1);
    if (els.glast) {
      var lr0 = S.lastRun;
      if (lr0) {
        els.glast.hidden = false;
        els.glast.textContent = (lr0.clear ? '🏁 ' : '💀 ') + 'DAY ' + lr0.day + ' · ' + fmtNum(lr0.distM) + 'm · +🪙' + fmtNum(lr0.total);
      } else { els.glast.hidden = true; els.glast.textContent = ''; }
    }
    var hints = {
      garage: '차량 카드를 누르면 바로 해금·장착! 보유 차량은 누르면 탑승!',
      engine: '⚙️ 엔진 · 코인만 있으면 원하는 단계를 바로 구매!',
      gearbox: '🔧 미션 · 코인만 있으면 원하는 단계를 바로 구매!',
      wheels: '🛞 바퀴 · 코인만 있으면 원하는 단계를 바로 구매!',
      boost: '🔥 부스터 · 코인만 있으면 로켓 부스터까지 바로 구매!',
      fuel: '⛽ 연료 · 코인만 있으면 원하는 단계를 바로 구매!',
      exhaust: '💨 배기관 · 코인만 있으면 원하는 단계를 바로 구매!',
      armor: '🛡️ 장갑 · 코인만 있으면 원하는 단계를 바로 구매!',
      weapon: '🔫 무기 · 카드를 누르면 해금·장착, 보유 무기는 바로 강화!',
      livery: '🎨 꾸미기 · 카드를 누르면 바로 구매·장착 (꾸미기용)'
    };
    if (els.hint) els.hint.innerHTML = hints[S.activeTab] || hints.garage;
    renderPerf();
    updateWeatherBadge();
    paintThumbs();
  }

  function updateWeatherBadge() {
    if (!els.wxi) return;
    var wx = WEATHERS[S.weatherId] || WEATHERS.day;
    els.wxi.textContent = wx.icon;
    els.wxn.textContent = wx.name + (ST && ST.meta ? ' · S' + ST.idx + ' ' + (ST.meta.short || ST.meta.name || '') : '');
    if (els.wx) els.wx.title = (save.weather === 'auto' ? '자동 순환' : '고정 선택') + ' · ' + wx.name + (ST && ST.meta && ST.meta.name ? ' · ' + ST.meta.name : '');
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
      var am = (hasW && S.car && S.car.ammo != null) ? S.car.ammo : null;
      els.firekey.textContent = am == null ? 'F' : (am < 0 ? 'F · ∞' : ('F · ' + Math.ceil(Math.max(0, am))));
      if (els.firebtn) els.firebtn.classList.toggle('is-empty', hasW && am != null && am >= 0 && am <= 0);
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
      ceilHits: 0, ceilTouch: 0,
      weaponCd: 0, vulcanSpin: 0, flameTick: 0, prevX: START_X, curLayer: 0, gL: [0, 0], wLayer: [0, 0], canDeck: false, launchT: 0,
      ammo: st.weapon ? st.weaponAmmo : 0, ammoMax: st.weapon ? (st.weaponAmmo > 0 ? st.weaponAmmo : 0) : 0, ammoWarned: false,
      jumpCd: 0, jumpLatch: false, jumped: false, rolled: false, ovLipT: 0,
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
    S.preview = null;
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
      var hmul = (ST.meta && ST.meta.hpMul) || 1;
      var hp = Math.round(t.hp * hmul * (t.boss ? (1 + 0.18 * (ST.idx - 1)) : sc));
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
    if (els.result) els.result.classList.remove('show');
    hideEnding();
  }

  /* ── zr15: 미보유 아이템 미리보기 ─────────────────────────────────────
     아직 사지 않은(코인 부족 포함) 차량·부품·무기·도색·문양 카드를 누르면
     위 정비소 프리뷰 화면에 그 아이템을 임시로 장착한 모습을 보여준다.
     · 실제 save(coins/owned/equipped)는 절대 건드리지 않는다 — 구매 성공 때만 바뀐다.
     · 출격(startRun)·계속 출발(resumeRun)·탭 이동·정비소 복귀(resetIdleCar) 때 preview를 지운다. */
  function clearPreview() { if (S.preview) S.preview = null; }
  function setPreview(kind, id, tier) { S.preview = { kind: kind, id: id, tier: (tier == null ? null : tier) }; }
  function isPreviewing(kind, id, tier) {
    var p = S.preview;
    if (!p || p.kind !== kind || p.id !== id) return false;
    if (kind === 'part' || kind === 'armor') return (p.tier == null ? null : p.tier) === (tier == null ? null : tier);
    return true;
  }
  function previewSave() {
    var sv = S.preview;
    if (!sv || !S.mounted) return null;
    if (!(S.mode === 'garage' || (S.mode === 'running' && S.shopPaused))) return null;
    var pv = {
      car: save.car, owned: save.owned,
      parts: Object.assign({}, save.parts || {}),
      armorParts: Object.assign({ front: 0, side: 0, rear: 0 }, save.armorParts || {}),
      weapon: save.weapon, weapons: save.weapons, paint: save.paint, decal: save.decal
    };
    if (sv.kind === 'car' && VEHICLES[sv.id]) { pv.car = sv.id; pv.owned = save.owned.concat([sv.id]); }
    else if (sv.kind === 'weapon' && WEAPONS[sv.id]) {
      pv.weapons = Object.assign({}, save.weapons);
      var ws0 = save.weapons[sv.id] || { owned: false, lvl: 0 };
      pv.weapons[sv.id] = { owned: true, lvl: Math.max(1, ws0.lvl || 1) };
      pv.weapon = sv.id;
    }
    else if (sv.kind === 'paint' && PAINTS[sv.id] && sv.id !== 'ghost') { pv.paint = sv.id; }
    else if (sv.kind === 'decal' && DECALS[sv.id]) { pv.decal = sv.id; }
    else if (sv.kind === 'part' && PART_TIERS[sv.id]) { pv.parts[sv.id] = clamp(Math.floor(Number(sv.tier) || 0), 0, PART_MAX); }
    else if (sv.kind === 'armor' && ARMOR_TIERS[sv.id]) { pv.armorParts[sv.id] = clamp(Math.floor(Number(sv.tier) || 0), 0, PART_MAX); }
    else return null;
    return pv;
  }
  function previewBadgeText() {
    var p = S.preview;
    if (!p) return '';
    var name = '', cost = 0;
    if (p.kind === 'car' && VEHICLES[p.id]) { name = VEHICLES[p.id].name; cost = VEHICLES[p.id].cost || 0; }
    else if (p.kind === 'weapon' && WEAPONS[p.id]) { name = WEAPONS[p.id].name; cost = WEAPONS[p.id].cost || 0; }
    else if (p.kind === 'paint' && PAINTS[p.id]) { name = PAINTS[p.id].name; cost = PAINTS[p.id].cost || 0; }
    else if (p.kind === 'decal' && DECALS[p.id]) { name = DECALS[p.id].name; cost = DECALS[p.id].cost || 0; }
    else if (p.kind === 'part' || p.kind === 'armor') {
      var isArm = p.kind === 'armor';
      var tiers = (isArm ? ARMOR_TIERS : PART_TIERS)[p.id] || [];
      var T = tiers[p.tier] || {};
      name = T.name || '';
      if (p.tier > 0) cost = isArm ? (ARMOR_COSTS[p.tier - 1] || 0) : (PART_COSTS[p.tier - 1] || 0);
    }
    return '👀 미리보기 · ' + name + (cost > 0 ? ' · 🪙 ' + fmtNum(cost) : '');
  }

  function startRun() {
    if (!S.mounted) return;
    clearTimeout(S.autoShopTimer); S.autoShopTimer = 0;
    ST = buildStageData(save.stage);
    save.day = Math.max(0, Math.floor(Number(save.day) || 0)) + 1;
    S.stats = getStats();
    S.mode = 'running';
    S.shopPaused = false;
    S.preview = null;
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
    S.turretAng = 0; S.aimWorld = 0; S.fireFlash = 0; S.flameOn = false; S.laserOn = false; S.laserBeam = null; S.laserSfxT = 0;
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
    S.cam.shake = 0; S.cam.shakeDX = 0; S.cam.shakeDY = 0; S.cam.shakeD = 0;
    S.hitStop = 0; S.combo = 0; S.comboT = 0; S.comboPop = 0; S.skids = [];
    hideOverlays();
    keys.gas = keys.brake = keys.boost = keys.fire = keys.jump = false;
    touch.gas = touch.brake = touch.boost = touch.fire = touch.jump = false;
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
    flip:   { title: '🔄 차량 전복!', sub: '차량이 뒤집혀 멈췄습니다. <b>바퀴·서스펜션</b>을 올리고, 공중에서는 <b>←</b>로 자세를 잡으세요!', cls: 'bad', sfx: 'crash' },
    goal:   { title: '🏁 안전지대 도착!', sub: '', cls: 'clear', sfx: 'fanfare' }
  };

  function finishRun(reason) {
    if (S.mode !== 'running') return;
    var meta = ST.meta;
    var distM = clamp(Math.floor((S.car.x - START_X) / PPM), 0, meta.goalM);
    var clear = reason === 'goal';
    var finalClear = clear && (meta.final === true || meta.n === STAGES.length);
    var distBonus = Math.floor(distM * 0.10);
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
    S.preview = null;
    S.stats = getStats();
    ZRAudio.stopRun();

    /* 보상 지급 및 저장 */
    var prevBestM = S.run.prevBestM || 0;
    save.coins += pending;
    save.runs++;
    save.totalKills = Math.max(0, Math.floor(Number(save.totalKills) || 0)) + Math.max(0, Math.floor(Number(S.run.kills) || 0));
    if (finalClear) save.escapes = Math.max(0, Math.floor(Number(save.escapes) || 0)) + 1;
    var prevSt = save.stats[escapeStage(meta.n)];
    var isRecord = distM > prevSt.best;
    if (isRecord) prevSt.best = distM;
    if (clear) prevSt.clears++;
    if (clear && meta.n < STAGES.length && save.unlockedStage < meta.n + 1) save.unlockedStage = meta.n + 1;
    recordBest(distM);
    saveGame();

    /* ── 최종 스테이지 클리어: 🚁 구조 헬기 탈출 엔딩 ── */
    if (finalClear) {
      S.lastRun = { day: S.run.day || save.day, distM: distM, kills: S.run.kills, total: total, coins: earnCoins, bonus: distBonus + clearBonus, clear: true, reason: reason, stage: meta.n, record: isRecord, final: true };
      els.result.classList.remove('show');
      SND.play('fanfare');
      showBanner('🚁 구조 헬기 탈출 성공!!', 'good', 2600);
      for (var fe = 0; fe < 6; fe++) burstFireworks(S.car.x + 110 + fe * 80, S.car.y - 190 - (fe % 2) * 60);
      S.cam.shake = 8;
      S.endingPending = { distM: distM, total: total, earnCoins: earnCoins };
      S.endDelay = 1.35;
      S.endFxT = 0;
      S.endingActive = false;
      renderPanel();
      updateHud();
      return;
    }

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
    els.rnext.textContent = '▶ 다음 스테이지 ' + (meta.n + 1) + ' 도전';
    els.result.classList.add('show');
    SND.play(clear ? 'fanfare' : (R.sfx || 'lose'));
    if (clear) {
      showBanner('🏁 STAGE ' + meta.n + ' CLEAR!', 'good', 2200);
      for (var i = 0; i < 5; i++) burstFireworks(S.car.x + 120 + i * 90, S.car.y - 140 - (i % 2) * 50);
      S.cam.shake = 8;
    } else {
      showBanner(R.title, 'bad', 1800);
    }
    /* 결과 화면은 버튼 클릭으로만 이동한다 — 자동 전환 타이머 없음 */
    S.lastRun = { day: S.run.day || save.day, distM: distM, kills: S.run.kills, total: total, coins: earnCoins, bonus: distBonus + clearBonus, clear: clear, reason: reason, stage: meta.n, record: isRecord };
    clearTimeout(S.autoShopTimer); S.autoShopTimer = 0;
    renderPanel();
    updateHud();
  }
  function escapeStage(n) { return n; }

  /* ── 최종 탈출 엔딩 오버레이 ────────────────────────────────────── */
  function hideEnding() {
    S.endingActive = false;
    S.endingPending = null;
    if (els.ending) els.ending.classList.remove('show');
  }
  function endingBest() {
    var best = 0;
    for (var i = 0; i < STAGES.length; i++) { var r = save.stats[STAGES[i].n]; if (r && r.best > best) best = r.best; }
    return best;
  }
  function showEnding(distM, total, earnCoins) {
    S.endingActive = true; S.endFxT = 0;
    var v = VEHICLES[save.car] || VEHICLES.compact;
    var day = Math.max(1, Math.floor(Number(save.day) || 0));
    var kills = Math.max(0, Math.floor(Number(save.totalKills) || 0));
    var best = Math.max(endingBest(), distM);
    if (els.endDay) els.endDay.textContent = 'DAY ' + fmtNum(day);
    if (els.endKills) els.endKills.textContent = fmtNum(kills) + '마리';
    if (els.endCar) els.endCar.textContent = v.emoji + ' ' + v.name;
    if (els.endBest) els.endBest.textContent = fmtNum(best) + 'm';
    if (els.endRun) els.endRun.innerHTML = '이번 탈출: 처치 <b>' + fmtNum(S.run.kills) + '마리</b> · 획득 코인 <b>+' + fmtNum(total) + '</b>' + ((save.escapes || 0) > 1 ? ' · 탈출 ' + fmtNum(save.escapes) + '회' : '');
    if (els.confetti) {
      var cols = ['#ffd23d', '#ff5c7a', '#8dffb8', '#8de6ff', '#ffa64d', '#d0a0ff', '#ffffff'];
      var hh = (els.wrap && els.wrap.clientHeight) || 300;
      var html = '';
      for (var ci = 0; ci < 70; ci++) {
        var lx = (ci * 17 + (ci * 7) % 13) % 100;
        var dur = 2.2 + ((ci * 13) % 9) * 0.28;
        var del = ((ci * 11) % 20) * 0.12;
        var col = cols[ci % cols.length];
        var ww = 5 + (ci % 4) * 2, ht = 9 + (ci % 3) * 4;
        html += '<i style="--cx:' + lx + '%;--cc:' + col + ';--cd:' + dur.toFixed(2) + 's;--cdelay:' + del.toFixed(2) + 's;--fall:' + (hh + 40) + 'px;width:' + ww + 'px;height:' + ht + 'px"></i>';
      }
      els.confetti.innerHTML = html;
    }
    if (els.ending) els.ending.classList.add('show');
  }
  /* 🔄 처음부터 새 도전: 진행도·장비·코인은 초기화하되 역대 기록(최고 거리·총 처치·탈출 횟수)은 보존 */
  function newGameFromEnding() {
    var keepStats = save.stats;
    var keepKills = Math.max(0, Math.floor(Number(save.totalKills) || 0));
    var keepEsc = Math.max(0, Math.floor(Number(save.escapes) || 0));
    save = defaultSave();
    STAGES.forEach(function (stg) {
      if (keepStats && keepStats[stg.n]) {
        save.stats[stg.n].best = Math.max(0, Math.floor(Number(keepStats[stg.n].best) || 0));
        save.stats[stg.n].clears = Math.max(0, Math.floor(Number(keepStats[stg.n].clears) || 0));
      }
    });
    save.totalKills = keepKills; save.escapes = keepEsc;
    save.stage = 1; save.unlockedStage = 1;
    saveGame();
    hideEnding(); hideOverlays();
    clearTimeout(S.autoShopTimer); S.autoShopTimer = 0;
    ST = buildStageData(1);
    resetIdleCar();
    S.activeTab = 'garage';
    renderPanel(); updateHud();
    SND.play('start');
    showBanner('🔄 새로운 도전 시작! 스테이지 1부터 다시 질주!', 'good', 2600);
  }
  /* 🔧 정비소에서 자유 주행: 엔딩을 닫고 정비소로 (최종 스테이지 클리어·해금 유지) */
  function endingToGarage() {
    hideEnding();
    gotoGarage(false);
    S.activeTab = 'garage';
    renderPanel(); updateHud();
    SND.play('select');
    showBanner('🔧 정비소 — 자유롭게 업그레이드하고 다시 달려보세요!', 'good', 2400);
  }

  function nextStage() {
    clearTimeout(S.autoShopTimer); S.autoShopTimer = 0;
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

  function gotoGarage(auto) {
    clearTimeout(S.autoShopTimer); S.autoShopTimer = 0;
    if (els.result) els.result.classList.remove('show');
    resetIdleCar();
    S.activeTab = save.coins > 0 ? 'engine' : 'garage';
    renderPanel();
    updateHud();
    scrollPanelIntoView();
    if (auto && S.lastRun) {
      var lr = S.lastRun;
      var head = lr.clear ? ('🏁 DAY ' + lr.day + ' 클리어! ') : ('🔧 DAY ' + lr.day + ' 정산 · ');
      showBanner(head + fmtNum(lr.distM) + 'm · 처치 ' + lr.kills + ' · 🪙 +' + fmtNum(lr.total) + ' → 업그레이드!', 'good', 3800);
    }
  }

  /* ── 정비소(차고·부품·장갑·무기) 언제든 열기 ───────────────────────────── */
  function scrollPanelIntoView() {
    if (window.matchMedia && window.matchMedia('(max-width: 859px)').matches && els.gsheet && els.gsheet.scrollIntoView) {
      try { els.gsheet.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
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
    keys.gas = keys.brake = keys.boost = keys.fire = keys.jump = false;
    touch.gas = touch.brake = touch.boost = touch.fire = touch.jump = false;
    clearDownButtons();
  }

  function openShop(tab) {
    if (!S.mounted) return;
    var changed = tab && tab !== S.activeTab;
    if (tab) S.activeTab = normTab(tab);
    S.preview = null;
    if (S.mode === 'running') {
      pauseDrivingForShop();
      SND.play('click');
      renderPanel(); updateHud();
      showBanner('🔧 정비소 — 일시정지 중! 강화 후 ▶ 계속 출발!', 'good', 1500);
      scrollPanelIntoView();
      return;
    }
    SND.play('click');
    renderPanel();
    scrollPanelIntoView();
  }

  /* G 키·🏪 상점 버튼 토글: 달리는 중이면 정비소에서 일시정지, 정비소에서는 ▶ 출발, 정지 중이면 이어서 출발 */
  function toggleShop(tab) {
    if (!S.mounted) return;
    if (S.mode === 'running') {
      if (S.shopPaused && !tab) { resumeRun(); return; }
      openShop(tab);
      return;
    }
    if (S.mode === 'garage' && !tab) { startRun(); return; }
    openShop(tab);
  }

  function resumeRun() {
    if (S.mode !== 'running' || !S.shopPaused) return;
    S.shopPaused = false;
    S.preview = null;
    keys.gas = keys.brake = keys.boost = keys.fire = keys.jump = false;
    touch.gas = touch.brake = touch.boost = touch.fire = touch.jump = false;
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
  function doAction(action, id, tier) {
    if (!action) return;
    /* 주행 중에도 상점 버튼은 항상 작동한다: 주행을 잠시 멈추고 모은 코인을 정산한 뒤 구매 */
    if (S.mode === 'running' && !S.shopPaused) pauseDrivingForShop();
    var st = getStats();
    /* 카드 자체를 누르면 바로 처리한다: 차량 = 해금·장착 / 보유 차량 = 탑승, 무기 = 해금·장착 / 장착 / 다음 레벨 강화 */
    if (action === 'carClick') {
      if (!VEHICLES[id]) return;
      if (save.owned.indexOf(id) >= 0) {
        clearPreview();
        if (save.car === id) { SND.play('click'); renderPanel(); return; }
        doAction('selcar', id);
      } else {
        doAction('buycar', id);
      }
      return;
    }
    if (action === 'weaponClick') {
      var wc = WEAPONS[id];
      if (!wc) return;
      var wcs = save.weapons[id];
      if (!wcs.owned) { doAction('buyWeapon', id); return; }
      clearPreview();
      if (save.weapon !== id) { doAction('eqWeapon', id); return; }
      if (wcs.lvl < weaponMaxLvl(id)) { doAction('upWeapon', id); return; }
      SND.play('click'); renderPanel();
      return;
    }
    if (action === 'buycar') {
      var v = VEHICLES[id];
      if (!v || save.owned.indexOf(id) >= 0) return;
      var idx = vehIdx(id);
      if (idx < 0) return;
      if (!vehUnlocked(id)) { setPreview('car', id); SND.play('click'); renderPanel(); showBanner('이전 차량을 먼저 해금하세요!', 'bad', 1300); return; }
      if (save.coins < v.cost) { setPreview('car', id); SND.play('click'); renderPanel(); showBanner(shortText(v.cost), 'bad', 2000); return; }
      clearPreview();
      save.coins -= v.cost;
      save.owned.push(id);
      save.car = id;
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
      clearPreview();
      save.car = id; saveGame(); SND.play('select');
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
      /* 선행 잠금 없음: 원하는 단계 tier를 바로 구매·장착 (미지정이면 다음 단계) */
      var wantT = (tier != null && isFinite(Number(tier))) ? clamp(Math.floor(Number(tier) || 0), 1, PART_MAX) : lvl + 1;
      if (wantT <= lvl) return;
      var cost = PART_COSTS[wantT - 1];
      if (save.coins < cost) { setPreview('part', id, wantT); SND.play('click'); renderPanel(); showBanner(shortText(cost), 'bad', 2000); return; }
      clearPreview();
      save.coins -= cost;
      save.parts[id] = wantT;
      saveGame();
      SND.play('upgrade');
      var ntP = partTier(id, wantT, false) || part;
      showBanner(ntP.icon + ' ' + ntP.name + ' 장착! (' + part.name + ' Lv.' + wantT + ')', 'good', 1500);
      if (S.mode === 'garage') resetIdleCar();
      renderPanel(); updateHud();
      return;
    }
    if (action === 'paint') {
      if (!PAINTS[id] || id === 'ghost') return;
      var pcost = PAINTS[id].cost || 0;
      if (save.paints.indexOf(id) < 0) {
        if (save.coins < pcost) { setPreview('paint', id); SND.play('click'); renderPanel(); showBanner(shortText(pcost), 'bad', 1900); return; }
        save.coins -= pcost; save.paints.push(id); SND.play('upgrade');
        showBanner('🎨 ' + PAINTS[id].name + ' 도색 구매·장착!', 'good', 1400);
      } else { SND.play('click'); }
      clearPreview();
      save.paint = id; saveGame(); renderPanel(); updateHud();
      return;
    }
    if (action === 'decal') {
      if (!DECALS[id]) return;
      var dcost = DECALS[id].cost || 0;
      if (save.decals.indexOf(id) < 0) {
        if (save.coins < dcost) { setPreview('decal', id); SND.play('click'); renderPanel(); showBanner(shortText(dcost), 'bad', 1900); return; }
        save.coins -= dcost; save.decals.push(id); SND.play('upgrade');
        showBanner('✨ ' + DECALS[id].name + ' 문양 구매·장착!', 'good', 1400);
      } else { SND.play('click'); }
      clearPreview();
      save.decal = id; saveGame(); renderPanel(); updateHud();
      return;
    }
    if (action === 'buyArmor') {
      var apart = null;
      for (var ai = 0; ai < ARMOR_PARTS.length; ai++) if (ARMOR_PARTS[ai].id === id) apart = ARMOR_PARTS[ai];
      if (!apart) return;
      if (!save.armorParts) save.armorParts = { front: 0, side: 0, rear: 0 };
      var alvl = save.armorParts[id] || 0;
      if (alvl >= PART_MAX) return;
      var awant = (tier != null && isFinite(Number(tier))) ? clamp(Math.floor(Number(tier) || 0), 1, PART_MAX) : alvl + 1;
      if (awant <= alvl) return;
      var acost = ARMOR_COSTS[awant - 1];
      if (save.coins < acost) { setPreview('armor', id, awant); SND.play('click'); renderPanel(); showBanner(shortText(acost), 'bad', 2000); return; }
      clearPreview();
      save.coins -= acost;
      save.armorParts[id] = awant;
      saveGame();
      SND.play('upgrade');
      var ntA = partTier(id, awant, true) || apart;
      showBanner(ntA.icon + ' ' + ntA.name + ' 장착! (' + apart.name + ' Lv.' + awant + ')', 'good', 1500);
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
      if (!weaponUnlocked(id)) { setPreview('weapon', id); SND.play('click'); renderPanel(); showBanner('이전 무기를 먼저 해금하세요!', 'bad', 1300); return; }
      if (save.coins < w.cost) { setPreview('weapon', id); SND.play('click'); renderPanel(); showBanner(shortText(w.cost), 'bad', 2000); return; }
      clearPreview();
      save.coins -= w.cost;
      ws.owned = true; ws.lvl = 1;
      save.weapon = id;
      saveGame(); SND.play('upgrade');
      syncCarWeapon();
      showBanner('🔫 ' + w.name + ' 장착!', 'good', 1500);
      renderPanel(); updateHud();
      return;
    }
    if (action === 'eqWeapon') {
      if (!WEAPONS[id] || !save.weapons[id].owned) return;
      clearPreview();
      save.weapon = id; saveGame(); SND.play('select');
      syncCarWeapon();
      renderPanel(); updateHud();
      return;
    }
    if (action === 'upWeapon') {
      var ww = WEAPONS[id]; if (!ww) return;
      var ww2 = save.weapons[id];
      if (!ww2.owned || ww2.lvl >= weaponMaxLvl(id)) return;
      clearPreview();
      var uc = weaponUpgradeCost(id, ww2.lvl + 1);
      if (save.coins < uc) { SND.play('wrong'); renderPanel(); showBanner(shortText(uc), 'bad', 2000); return; }
      save.coins -= uc;
      ww2.lvl++;
      saveGame(); SND.play('upgrade');
      syncCarWeapon();
      showBanner(ww.icon + ' ' + ww.name + ' Lv.' + ww2.lvl + ' 강화! (탄약 ' + weaponAmmoLabel(id, ww2.lvl) + ')', 'good', 1400);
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
      clearPreview();
      save = defaultSave();
      try { Arcade.storage.set(BEST_KEY, 0); } catch (e) {}
      saveGame();
      SND.play('wrong');
      showBanner('새 게임으로 초기화했습니다', 'good', 1600);
      ST = buildStageData(1);
      S.shopPaused = false;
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
    S.car.ammoMax = nst.weaponAmmo > 0 ? nst.weaponAmmo : 0;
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
  /* ── zr12: 타격감(Juice) 헬퍼 — 방향성 셰이크 · 히트스톱 · 콤보 ──────── */
  function addShake(power, dx, dy) {
    if (!(power > 0)) return;
    S.cam.shake = Math.max(S.cam.shake, power);
    if (dx || dy) {
      var m = Math.hypot(dx, dy) || 1;
      if (power >= (S.cam.shakeD || 0) * 0.85) { S.cam.shakeDX = dx / m; S.cam.shakeDY = dy / m; S.cam.shakeD = power; }
    }
  }
  function hitStop(ms) {
    if (S.mode !== 'running' || S.shopPaused) return;
    var s = ms / 1000;
    if (s > S.hitStop) S.hitStop = Math.min(0.06, s);
  }
  function bumpCombo(x, y, t) {
    S.combo = (S.comboT > 0 ? S.combo : 0) + 1;
    S.comboT = 2.4; S.comboPop = 1;
    if (S.combo > S.comboBest) S.comboBest = S.combo;
    if (S.combo === 3 || S.combo === 5 || S.combo === 8 || S.combo === 10 || (S.combo > 10 && S.combo % 5 === 0)) {
      addText(x, y - (t && t.h ? t.h * 0.15 : 0) - 10, 'COMBO x' + S.combo, S.combo >= 10 ? '#ff8a5c' : '#ffe27a', S.combo >= 10 ? 19 : 14);
    }
  }
  function spawnMuzzleFlash(x, y, ang, s) {
    addParticle({ type: 'muzzle', x: x, y: y, vx: Math.cos(ang) * 60, vy: Math.sin(ang) * 60, life: 0.09, maxLife: 0.09, size: (s || 1) * 20, rot: ang, grav: 0, drag: 0 });
    for (var i = 0; i < 4; i++) {
      var a = ang + (Math.random() - 0.5) * 0.9, sp = 150 + Math.random() * 280;
      addParticle({ type: 'spark', x: x, y: y, vx: Math.cos(a) * sp + ((S.car && S.car.vx) || 0) * 0.4, vy: Math.sin(a) * sp, life: 0.1 + Math.random() * 0.12, maxLife: 0.22, size: 1.3 + Math.random() * 1.4, grav: 200, drag: 1, color: '#ffe9b0' });
    }
    if (s >= 1.5) addParticle({ type: 'ring', x: x, y: y, vx: 0, vy: 0, life: 0.2, maxLife: 0.2, r0: 44, color: '#ffe0a0', size: 2.4, grav: 0, drag: 0 });
  }
  function spawnExplosionFx(x, y, r) {
    r = Math.max(20, r || 40);
    addParticle({ type: 'flash', x: x, y: y, vx: 0, vy: 0, life: 0.16, maxLife: 0.16, size: r * 0.95, grav: 0, drag: 0 });
    addParticle({ type: 'ring', x: x, y: y, vx: 0, vy: 0, life: 0.4, maxLife: 0.4, r0: r * 1.45, color: '#ffb46a', size: 5, grav: 0, drag: 0 });
    addParticle({ type: 'ring', x: x, y: y, vx: 0, vy: 0, life: 0.55, maxLife: 0.55, r0: r * 2.05, color: 'rgba(255,240,200,.55)', size: 2.5, grav: 0, drag: 0 });
    for (var i = 0; i < 10; i++) {
      var a = Math.random() * TAU, sp = 120 + Math.random() * 260;
      addParticle({ type: 'ember', x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, life: 0.4 + Math.random() * 0.4, maxLife: 0.8, size: 2 + Math.random() * 2.4, grav: 500, drag: 1.2, color: '#ffcf6a' });
    }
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
      var sp = 180 + Math.random() * 200;
      addParticle({ type: 'flame', x: wx + (Math.random() - 0.5) * 6, y: wy + (Math.random() - 0.5) * 6, vx: Math.cos(a) * sp + c.vx * 0.55, vy: Math.sin(a) * sp + c.vy * 0.4 + 20, life: 0.16 + Math.random() * 0.1, maxLife: 0.28, size: 4.5 + Math.random() * 4.5, grav: -60, drag: 2.2 });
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
    addShake(9, x - ((S.car && S.car.x) || x), y - ((S.car && S.car.y) || y));
    hitStop(32);
    SND.play('explosion'); ZRAudio.play('explosion');
    addParticle({ type: 'ring', x: x, y: y, vx: 0, vy: 0, life: 0.34, maxLife: 0.34, r0: aoe * 1.05, color: '#ffd27a', size: 4, grav: 0, drag: 0 });
    spawnExplosionFx(x, y, aoe * 0.55);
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
    if (cause === 'crush' || cause === 'blade') { if (Math.random() < 0.6) spawnSpark(z.x + (Math.random() - 0.5) * t.r, z.y - t.h * 0.55, 2, '#fff0c8'); }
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
    bumpCombo(z.x, z.y - t.h - 30, t);
    for (var i = 0; i < (t.boss ? 26 : (t.id === 'brute' ? 14 : 7)); i++) spawnBlood(z.x, z.y - t.h * 0.55, z.facing * -1);
    if (t.gem) {
      S.pickups.push({ x: z.x + (Math.random() - 0.5) * 30, y: z.y - t.h * 0.6, kind: 'gem', val: t.boss ? 40 : 12, taken: false, ph: Math.random() * TAU, drop: true, vy: -260 - Math.random() * 80 });
    }
    if (t.boss) {
      addShake(12, z.facing * -1, -0.4);
      hitStop(46);
      spawnExplosionFx(z.x, z.y - t.h * 0.5, 86);
      showBanner('☠ 알파 좀비 처치! +' + t.reward + ' 코인', 'good', 1700);
      addText(z.x, z.y - t.h - 8, 'BOSS DOWN!', '#ffb066', 20);
      SND.play('boom'); ZRAudio.play('explosion');
    } else if (t.id === 'brute') {
      hitStop(26);
      spawnExplosionFx(z.x, z.y - t.h * 0.5, 46);
      SND.play('pickup'); ZRAudio.play('smash');
    } else {
      SND.play('pickup');
    }
  }

  /* ── 차량 물리 ──────────────────────────────────────────────────── */
  function weaponMountBase(bv) {
    var m = WEAPON_MOUNT[bv.shape];
    if (m) return { x: m.x, y: m.y, barrel: m.barrel };
    return { x: 0, y: (bv.axleY + 5) - bv.bodyH, barrel: 20 };
  }
  function weaponMount(v) {
    var k = v.base ? (v.scale || 1) : 1;
    var m = weaponMountBase(v.base || v);
    return { x: m.x * k, y: m.y * k, barrel: m.barrel * k };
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
    if (impact < 1020) {
      /* 점프 착지: 서스펜션 바운스에 맞춰 먼지·작은 흔들림·쿵 소리로 무게감을 준다 */
      var jc = S.car;
      if (impact >= 320 && jc && jc.jumped) {
        jc.jumped = false;
        var jlgy = zGy(jc.curLayer || 0, jc.x);
        if (!isNaN(jlgy)) for (var ji = 0; ji < 6; ji++) spawnDust(jc.x + (Math.random() - 0.5) * 44, jlgy, jc.vx * 0.25 + (Math.random() - 0.5) * 60);
        addShake(Math.min(4.2, impact / 300), 0, -1);
        SND.play('cushion'); ZRAudio.play('land');
        for (var sk1 = 0; sk1 < 2; sk1++) { var swx1 = jc.x + (sk1 ? 1 : -1) * (S.stats.v.wb * 0.5) * Math.cos(jc.ang); S.skids.push({ x: swx1, y: zGy(jc.curLayer || 0, swx1) + 3, len: 14, life: 5.5, maxLife: 5.5, a: 0.5 }); }
        addParticle({ type: 'ring', x: jc.x, y: jlgy + 4, vx: 0, vy: 0, life: 0.3, maxLife: 0.3, r0: 46 + impact * 0.03, color: 'rgba(220,190,150,.55)', size: 2.6, grav: 0, drag: 0 });
      }
      return;
    }
    if (S.car) S.car.jumped = false;
    var st = S.stats, c = S.car;
    var dmg = (impact - 1020) * 0.045 * st.impactTaken;
    if (dmg >= 1) {
      var lgy = zGy(c.curLayer || 0, c.x);
      hurtCar(dmg, 'rear', c.x, lgy);
      if (S.mode !== 'running') return;
      addShake(Math.min(12, 3 + dmg * 0.35), 0, -1);
      SND.play('crash'); ZRAudio.play('land');
      for (var i = 0; i < 8; i++) spawnDust(c.x + (Math.random() - 0.5) * 50, lgy, c.vx * 0.3);
      for (var sk2 = 0; sk2 < 2; sk2++) { var swx2 = c.x + (sk2 ? 1 : -1) * (st.v.wb * 0.5) * Math.cos(c.ang); S.skids.push({ x: swx2, y: lgy + 3, len: 18, life: 5.5, maxLife: 5.5, a: 0.55 }); }
      spawnExplosionFx(c.x, lgy - 6, 32);
      addText(c.x, c.y - 44, '-' + Math.round(dmg) + ' 충격', '#ff8a9b', 12);
    }
  }

  /* 터널 천장(지하통로 슬래브)·고가다리 아랫면 충돌: 루프·포탑·장갑·배기 상단이 천장을 뚫지 않게 막는다.
     천장 여유(NEED_CLEAR)가 가장 큰 차량 풀 장착보다 넉넉해서 정상 주행 중에는 닿지 않는다. */
  function ceilingOverCar(c, v) {
    if (!ST || !ST.blocks) return null;
    var k = v.base ? (v.scale || 1) : 1;
    var roofH = vehicleTopOf(v);
    var cl = c.curLayer || 0;
    var cosA = Math.cos(c.ang), sinA = Math.sin(c.ang);
    var offs = [-v.len * 0.32, 0, v.len * 0.32];
    var best = null;
    for (var bi = 0; bi < ST.blocks.length; bi++) {
      var z = ST.blocks[bi];
      if (z.kind !== 'underpass' && z.kind !== 'overpass') continue;
      if (z.kind === 'underpass' && cl !== 1) continue;
      if (z.kind === 'overpass') {
        /* 고가 램프에서 점프해 막 날아오르는 중에는 앞쪽 상판에 걸지 않는다 (보통 차량은 램프를 타고 올라가 고가 아래로 통과) */
        if (cl === 2 || c.canDeck || (c.ovLipT || 0) > 0 || (c.airTime || 0) > 0.05) continue;
      }
      for (var i = 0; i < offs.length; i++) {
        var lx = offs[i] * k;
        var wx = c.x + lx * cosA + roofH * sinA;
        var wy = c.y + lx * sinA - roofH * cosA;
        var cy = null;
        if (z.kind === 'underpass') {
          if (!((wx >= z.t0 - 18 && wx <= z.gapX0) || (wx >= z.gapX1 && wx <= z.tFlatEnd + 12))) continue;
          if (c.y < z.ceilY - 4) continue;
          cy = z.ceilY;
        } else {
          if (wx < z.x0 || wx > z.x1) continue;
          cy = z.deckY + 16;
          if (c.y < cy - 4) continue;
        }
        var pen = cy - wy;
        if (pen > 0.5 && (!best || pen > best.pen)) best = { pen: pen, y: cy, kind: z.kind };
      }
    }
    return best;
  }

  function updateCar(dt, drivable) {
    var c = S.car, st = S.stats, v = st.v;
    if (c.rolled) { c.vx = 0; c.vy = 0; c.av = 0; c.boosting = false; return; }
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
    /* ⬆️ 점프: 바퀴가 땅(도로·다리·지하바닥)에 닿아 있을 때만 위로 솟구친다 (착지 후 쿨타임) */
    var wantJump = drivable && inputOn('jump');
    if (c.jumpCd > 0) c.jumpCd = Math.max(0, c.jumpCd - dt);
    if (wantJump && !c.jumpLatch && c.jumpCd <= 0 && (c.onGround || c.airTime <= 0.06)) {
      var jmul = clamp(1.18 - 0.13 * ((v.mass || 1) - 0.6), 0.72, 1.12) * (v.jumpMul || 1);   /* 무거운 차일수록 낮게, 슈퍼 탱크는 로켓 점프로 높게 */
      c.vy = Math.min(c.vy, 0) - 575 * jmul;   /* 2026-12-22 zr11: 점프 높이 재상향 (600→525→575, 높이 ∝ 속도² → 525 대비 1.20배). 전 18차종 × 전 스테이지 점프 도달 검증값 */
      var liftH = Math.max(c.comp[0] || 0, c.comp[1] || 0) + 2;
      c.y -= liftH; c.comp[0] = 0; c.comp[1] = 0; c.contact[0] = false; c.contact[1] = false;
      c.av = c.av * 0.3;
      c.jumpCd = 0.42; c.jumpLatch = true; c.jumped = true; c.airTime = 0;
      S.cam.shake = Math.max(S.cam.shake, 1.8);
      var jgy = zGy(c.curLayer || 0, c.x);
      for (var jd = 0; jd < 8; jd++) spawnDust(c.x + (Math.random() - 0.5) * v.len * 0.8, isNaN(jgy) ? c.y + v.axleY + v.wheelR : jgy, c.vx * 0.3 - 40 + Math.random() * 80);
      addText(c.x, c.y - v.bodyH - 26, '⬆ 점프!', '#8dffb8', 12);
      SND.play('jump');
    }
    if (!wantJump) c.jumpLatch = false;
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
        /* 지하통로 구멍으로 떨어지며 진입할 때: 출구 쪽 지상 절벽에 앞바퀴가 걸려 튕기거나 전복하지 않도록,
           천장 높이 아래로 내려간 바퀴는 터널 바닥(layer 1)으로 이어서 굴러 내려가게 한다. */
        if (gd.layer === 0 && ST && ST.blocks) {
          for (var ubi = 0; ubi < ST.blocks.length; ubi++) {
            var uz = ST.blocks[ubi];
            if (uz.kind !== 'underpass') continue;
            if (wx > uz.gapX1 - 2 && wx < uz.tFlatEnd + 14 && wy > uz.ceilY + 20 && wy < uz.floorY + 140) {
              var g1 = wheelGround(wx, wy, v.wheelR, 1, false);
              if (!isNaN(g1.y) && g1.layer === 1) gd = g1;
              break;
            }
          }
        }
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
          /* 공중 자세: 속도 방향 쪽으로 부드럽게 수렴(비례+미분) — 과도한 회전으로 뒤집히지 않게 */
          var tgtA = clamp(Math.atan2(c.vy, Math.max(220, Math.abs(c.vx))) * 0.35, -0.42, 0.42);
          var dA = angNorm(tgtA - c.ang);
          c.av += clamp(dA * 6.5 - c.av * 1.9, -9, 9) * h;
          if (ctrl !== 0) c.av += ctrl * 4.6 * h;
        }
      }
      if (c.boosting) {
        var bmN = clamp(v.boostMul || 1, 0.85, 1.9);
        /* 니트로는 차를 하늘로 띄우지 않는다: 지면에 닿아 있을 땐 접지 다운포스로 바퀴를 붙여
           앞으로 강하게 밀고 나가며, 공중에선 상승 추진 없이 수평으로만 약하게 민다. */
        if (grounded) {
          ay += 520 * bmN;
        } else {
          c.vx += Math.cos(c.ang) * Math.min(st.boostAccel * 0.32, 420) * h;
          if (c.vy < 0 && !(c.launchT > 0) && !c.jumped) c.vy += 760 * h;   /* 공중 상승 속도를 깎아 과상승 방지 (고가 런치패드 발사 중·점프 상승 구간은 유지: 부스트를 켠 채 점프해도 점프 높이가 깎이지 않게) */
        }
      }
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
        /* 지면에 닿아 있는 동안에는 회전 속도를 제한해 점프대 끝에서 '다이빙'처럼 뒤집히지 않게 한다 */
        c.av = clamp(c.av, -2.6, 2.6);
      } else {
        /* 공중: 회전 감쇠를 조금 더 줘서 착지 때 뒤집힘 방지 (공중 자세 조절은 그대로 가능) */
        c.av *= (1 - 2.2 * h);
        c.av = clamp(c.av, -4.5, 4.5);
      }
      var sp2 = c.vx * c.vx + c.vy * c.vy;
      if (sp2 > 100) {
        var dragF = 0.00000005 * sp2 * h;
        c.vx -= c.vx * dragF; c.vy -= c.vy * dragF * 0.62;
      }
      c.vx += ax * h; c.vy += ay * h; c.av += angAcc * h;
      c.vx = clamp(c.vx, -3000, 3000); c.vy = clamp(c.vy, -2800, 2800); c.av = clamp(c.av, -12, 12);
      c.x += c.vx * h; c.y += c.vy * h; c.ang += c.av * h;
      /* 천장 충돌: 머리(루프·포탑)를 천장에 부딪히면 밀어내리고 상승 속도를 꺾는다 */
      var ceilHit = ceilingOverCar(c, v);
      if (ceilHit) {
        c.ceilTouch = (c.ceilTouch || 0) + 1;
        c.y += Math.min(ceilHit.pen, 24);
        if (c.vy < 0) {
          var bonk = -c.vy;
          c.vy = 0;
          if (bonk > 240) {
            c.ceilHits = (c.ceilHits || 0) + 1;
            if (bonk > 460 && drivable) hurtCar((bonk - 460) * 0.012, 'front', c.x, c.y - vehicleTopOf(v));
            S.cam.shake = Math.max(S.cam.shake, Math.min(6, bonk / 220));
            if (drivable && S.mode === 'running') addText(c.x, c.y - vehicleTopOf(v) - 6, '💥 천장 충돌!', '#ff8a9b', 12);
          }
        }
        c.av *= 0.65;
      }
      if (anyC) {
        if (c.airTime > 0.13 && preVy > impactVy) impactVy = preVy;
        c.airTime = 0;
      } else {
        c.airTime += h;
      }
    }
    if (v.shape === 'tank' || v.shape === 'supertank') c.trackOff = (c.trackOff || 0) + (c.vx / (v.wheelR || 27)) * dt;
    c.onGround = c.contact[0] || c.contact[1];
    if (c.contact[1] && !isNaN(c.gL[1])) c.curLayer = c.wLayer[1];
    else if (c.contact[0] && !isNaN(c.gL[0])) c.curLayer = c.wLayer[0];
    /* 전복(뒤집힘): (1) 바퀴가 땅에 닿은 채 |angle| > 1.8 rad  (2) 지붕(차체 상단)이 지면에 닿음
       → 즉시 멈추고(vx=0) 정산 → 자동 정비소 복귀 */
    var anNow = Math.abs(angNorm(c.ang));
    var roofLy = v.axleY + 5 - v.bodyH;
    var roofWX = c.x - roofLy * Math.sin(c.ang), roofWY = c.y + roofLy * Math.cos(c.ang);
    var roofGy = zGy(c.curLayer || 0, roofWX); if (isNaN(roofGy)) roofGy = groundAt(roofWX);
    var roofHit = anNow > 1.25 && !isNaN(roofGy) && roofWY >= roofGy - 6;
    if (drivable && ((c.onGround && anNow > 1.8) || roofHit)) {
      c.rolled = true;
      c.vx = 0; c.vy = 0; c.av = 0; c.boosting = false; c.comp[0] = 0; c.comp[1] = 0;
      S.cam.shake = Math.max(S.cam.shake, 10);
      var flGy = zGy(c.curLayer || 0, c.x);
      if (isNaN(flGy)) flGy = c.y + v.axleY + v.restExt + v.wheelR;
      for (var fdi = 0; fdi < 12; fdi++) spawnDust(c.x + (Math.random() - 0.5) * v.len, flGy, (Math.random() - 0.5) * 160);
      for (var fsp = 0; fsp < 8; fsp++) spawnSpark(c.x + (Math.random() - 0.5) * v.len * 0.6, c.y + v.axleY - 6, 2, '#ffd27a');
      SND.play('crash'); ZRAudio.play('crashMetal');
      addText(c.x, c.y - v.bodyH - 24, '🔄 전복!', '#ff8a9b', 16);
      finishRun('flip');
      return;
    }
    if (c.launchT > 0) c.launchT = Math.max(0, c.launchT - dt);
    else if ((c.curLayer | 0) !== 2 && c.onGround) c.canDeck = false;
    if (c.ovLipT > 0) c.ovLipT = Math.max(0, c.ovLipT - dt);
    /* 고가도로 진입 런치패드: 부스트를 켜고 점프대를 넘으면 위층(고가)으로 발사 / 부스트 없이 램프를 넘어도 잠시 상판 충돌 유예 */
    if (drivable && ST && ST.blocks) {
      for (var bi2 = 0; bi2 < ST.blocks.length; bi2++) {
        var blk = ST.blocks[bi2];
        if (blk.kind === 'overpass' && prevX < blk.lipX && c.x >= blk.lipX && c.y < blk.lipY + 60 && c.vx > 50 && (c.curLayer || 0) === 0) c.ovLipT = 0.55;
        if (blk.kind === 'overpass' && prevX < blk.lipX && c.x >= blk.lipX && c.y < blk.lipY + 48 && c.vx > 200 && c.boosting && (c.curLayer || 0) === 0) {
          /* 상판 높이(터널 여유 높이)에 맞춰 발사 속도를 계산해 부스트하면 가장 큰 차량도 윗길에 닿도록
             (공중 부스터 상승 추진을 없앤 뒤에도 닿도록 실제 중력 1800 기준 + 여유) */
          var needJ = NEED_CLEAR + 16 - 70 + 55;
          var jumpVy = Math.max(640, Math.sqrt(2 * 1920 * needJ));
          c.vy = Math.min(c.vy, -jumpVy);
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
      if (spd > 110) c.moved = true;
      if (c.airTime <= 0.03 && Math.abs(c.vx) < 30 && Math.abs(c.vy) < 70 && (c.moved || gas || brake || c.boosting)) c.stuckT += dt; else c.stuckT = Math.max(0, c.stuckT - dt * 2);
      if (c.stuckT > 2.6) { finishRun('stuck'); return; }
      if (c.x > S.run.maxDist) S.run.maxDist = c.x;
      if (c.hurtFlash > 0) c.hurtFlash = Math.max(0, c.hurtFlash - dt * 1.6);
      for (var kside in c.armorHit) { if (c.armorHit[kside] > 0) c.armorHit[kside] = Math.max(0, c.armorHit[kside] - dt * 4); }
      if (c.boosting) { for (var b = 0; b < 2; b++) spawnBoostFlame(c); }
      /* 배기 연기·불꽃: 배기관 단계(exhaust)에 따라 뒤쪽 배기구/스택에서 퍼석퍼석 → 화염까지 */
      c.exPuff = (c.exPuff || 0) - dt;
      var exl = clamp((save.parts && save.parts.exhaust) || 0, 0, 5);
      if (gas && spd > 220 && c.exPuff <= 0) {
        c.exPuff = [0.075, 0.065, 0.058, 0.05, 0.045, 0.036][exl] || 0.075;
        var exLX, exLY;
        if (exl >= 3) {
          exLX = -v.len * 0.5 * (exl >= 4 ? 0.56 : 0.5);
          exLY = ((v.axleY + 5) - v.bodyH) - (exl >= 5 ? 28 : exl >= 4 ? 24 : 17);
        } else {
          exLX = -v.len * 0.5 - 6; exLY = v.axleY - 2;
        }
        var cosE = Math.cos(c.ang), sinE = Math.sin(c.ang);
        var exx = c.x + exLX * cosE - exLY * sinE;
        var exy = c.y + exLX * sinE + exLY * cosE;
        var exSmCol = exl <= 1 ? 'rgba(120,118,130,' : exl === 2 ? 'rgba(150,170,205,' : exl === 3 ? 'rgba(70,66,72,' : exl === 4 ? 'rgba(36,34,40,' : 'rgba(255,190,120,';
        var exSz = 4 + Math.min(4, (save.parts && save.parts.engine) || 0) + exl * 0.9;
        addParticle({ type: 'smoke', x: exx, y: exy, vx: -c.vx * 0.12 - 20 + Math.random() * 20, vy: -18 - Math.random() * 22 - exl * 5, life: 0.42 + exl * 0.05 + Math.random() * 0.18, maxLife: 0.7 + exl * 0.06, size: exSz, grav: -30, drag: 1.1, color: exSmCol });
        if (exl >= 5) {
          /* 하이퍼 배기: 불꽃 + 스파크 */
          for (var ef = 0; ef < 2; ef++) addParticle({ type: 'flame', x: exx + (Math.random() - 0.5) * 4, y: exy + (Math.random() - 0.5) * 4, vx: -c.vx * 0.22 - 60 + Math.random() * 40, vy: -30 - Math.random() * 40, life: 0.14 + Math.random() * 0.1, maxLife: 0.24, size: 3.6 + Math.random() * 2.6, grav: -50, drag: 2 });
          if (Math.random() < 0.45) addParticle({ type: 'spark', x: exx, y: exy, vx: -c.vx * 0.1 - 120 - Math.random() * 160, vy: -40 - Math.random() * 140, life: 0.24, maxLife: 0.24, size: 1.6, color: 'rgba(255,220,120,.95)', grav: 260, drag: 0.6 });
        } else if (exl >= 3 && Math.random() < (exl === 4 ? 0.6 : 0.32)) {
          /* 랠리/헤비 스택: 백파이어 불꽃 팝 + 스파크 */
          addParticle({ type: 'flame', x: exx, y: exy, vx: -c.vx * 0.15 - 30 + Math.random() * 30, vy: -26 - Math.random() * 30, life: 0.1 + Math.random() * 0.08, maxLife: 0.18, size: 2.6 + Math.random() * 2, grav: -40, drag: 2 });
          addParticle({ type: 'spark', x: exx, y: exy, vx: -c.vx * 0.08 - 80 - Math.random() * 120, vy: -30 - Math.random() * 120, life: 0.22, maxLife: 0.22, size: 1.4, color: 'rgba(255,190,90,.95)', grav: 260, drag: 0.6 });
        } else if (exl === 2 && Math.random() < 0.25) {
          addParticle({ type: 'spark', x: exx, y: exy, vx: -c.vx * 0.08 - 60 - Math.random() * 70, vy: -20 - Math.random() * 70, life: 0.2, maxLife: 0.2, size: 1.2, color: 'rgba(140,210,255,.9)', grav: 220, drag: 0.6 });
        }
      }
      if (c.boosting && !c.wasBoost) {
        SND.play('boost'); ZRAudio.play('boost');
        addParticle({ type: 'ring', x: c.x - Math.cos(c.ang) * v.len * 0.5, y: c.y + v.axleY - 4, vx: -c.vx * 0.2, vy: -10, life: 0.32, maxLife: 0.32, r0: 58, color: '#8de6ff', size: 3, grav: 0, drag: 1 });
        for (var bsx = 0; bsx < 6; bsx++) addParticle({ type: 'ember', x: c.x - Math.cos(c.ang) * v.len * 0.5 + (Math.random() - 0.5) * 14, y: c.y + v.axleY - 6 + (Math.random() - 0.5) * 10, vx: -c.vx * 0.35 - 60 - Math.random() * 120, vy: (Math.random() - 0.5) * 120, life: 0.25 + Math.random() * 0.2, maxLife: 0.45, size: 1.6 + Math.random() * 1.8, grav: 120, drag: 0.8, color: '#a8f0ff' });
      }
      c.wasBoost = c.boosting;
      /* zr12: 니트로 애프터버너 불꽃 링 */
      if (c.boosting) {
        c.ringT = (c.ringT || 0) - dt;
        if (c.ringT <= 0) {
          c.ringT = 0.085;
          var rwx = c.x - Math.cos(c.ang) * v.len * 0.5, rwy = c.y - Math.sin(c.ang) * v.len * 0.5 + v.axleY;
          addParticle({ type: 'ring', x: rwx, y: rwy, vx: -c.vx * 0.18, vy: -16, life: 0.22, maxLife: 0.22, r0: 22 + Math.random() * 14, color: '#8de6ff', size: 2.2, grav: 0, drag: 1 });
        }
      }
      /* zr12: 타이어 스키드 마크 (급가속·부스트·브레이크) */
      c.skidT = (c.skidT || 0) - dt;
      var skidWant = c.airTime < 0.04 && ((c.boosting && spd > 250) || (brake && spd > 280) || (gas && spd > st.maxSpeed * 0.86));
      if (skidWant && c.skidT <= 0) {
        c.skidT = 0.04;
        for (var swk = 0; swk < 2; swk++) {
          var swxk = c.x + (swk ? 1 : -1) * (v.wb * 0.5);
          var skgy = zGy(cl, swxk);
          if (!isNaN(skgy)) S.skids.push({ x: swxk, y: skgy + 3, len: 9 + Math.random() * 8, life: 5.5, maxLife: 5.5, a: 0.5 });
        }
        if (S.skids.length > 160) S.skids.splice(0, 24);
      }
      if (spd > 320 && c.airTime < 0.05 && Math.random() < dt * 24) {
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
      if (c.onGround && spd > 220 && (wxc.wet || wxc.snowFx) && Math.random() < dt * 26) {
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
            var crushBig = t.boss || t.id === 'brute';
            addShake(t.boss ? 9.5 : (crushBig ? 7 : 4.2), -z.facing, -0.35);
            if (crushBig) hitStop(t.boss ? 40 : 26);
            SND.play((t.id === 'walker' || t.id === 'runner') ? 'hit' : 'crash');
            ZRAudio.play('scream', t.id);
            if (crushBig || relSpeed > 600) addText(z.x, gz - t.h - 32, t.boss ? 'BOSS SMASH!' : (crushBig ? 'CRUSH!' : 'BONK!'), crushBig ? '#ffb066' : '#ffe27a', crushBig ? 18 : 13);
            spawnSpark(z.x, gz - t.h * 0.55, crushBig ? 8 : 4, '#ffe9b0');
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
            /* zr17: 부착 첫 프레임에 체력바가 NaN 좌표로 그려지던 버그 — 부착 즉시 달라붙은 좌표를 계산한다 */
            var ca0 = Math.cos(c.ang), sa0 = Math.sin(c.ang);
            z.clingX = c.x + z.offX * ca0 - z.offY * sa0;
            z.clingY = c.y + z.offX * sa0 + z.offY * ca0;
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
    S.laserOn = false;
    S.laserBeam = null;
    if (!w) return;
    var cl0 = c.curLayer || 0, v0 = st.v;
    /* 범퍼 배시(근접 부착물): 범퍼에 붙은 가시·도저·톱날·램으로 닿은 좀비를 갈고 장애물도 깎는다 */
    if (w.kind === 'melee') {
      S.turretAng = rotateTowards(S.turretAng, 0, 12 * dt);
      S.aimWorld = c.ang;
      if (c.weaponCd > 0) return;
      var wlvM = Math.max(1, st.weaponLvl || 1);
      var reach = v0.len * 0.5 + (w.range || 46) + (wlvM - 1) * 4;
      var x0 = c.x + v0.len * 0.30, x1 = c.x + reach;
      var topY = c.y - v0.bodyH - 34, botY = c.y + v0.axleY + v0.restExt + 20;
      var hitAny = false;
      var mdmg = w.dmg * st.weaponDmgMul;
      for (var mi = 0; mi < S.zombies.length; mi++) {
        var mz = S.zombies[mi];
        if (!mz.alive || (mz.layer || 0) !== cl0) continue;
        var mt = ZTYPES[mz.type];
        var mzx = mz.cling ? mz.clingX : mz.x, mzy = mz.cling ? mz.clingY : mz.y - mt.h * 0.5;
        if (mzx > x0 - mt.r * 0.5 && mzx < x1 + mt.r && mzy > topY && mzy < botY) {
          damageZombie(mz, mdmg, 'blade');
          /* 범퍼 칼날: 칼날이 스치는 지점에서 밝은 베기 스파크가 튄다 */
          if (mz.alive) spawnSpark(mzx - 6, mzy, (w.id === 'bumperblade' ? 7 : 4), (w.id === 'bumperblade' ? '#ffe9b0' : '#eaf3ff'));
          if (w.id === 'bumperblade' && mz.alive) spawnSpark(mzx - 2, mzy + (Math.random() - 0.5) * 12, 3, '#9fd8ff');
          for (var mb = 0; mb < 3; mb++) spawnBlood(mzx, mzy, 1);
          hitAny = true;
        }
      }
      for (var mo = 0; mo < S.obstacles.length; mo++) {
        var mob = S.obstacles[mo];
        if (mob.broken || (mob.layer || 0) !== cl0) continue;
        if (mob.x + mob.w * 0.5 > x0 && mob.x - mob.w * 0.5 < x1) {
          damageObstacle(mob, mdmg * 0.35);
          spawnSpark(mob.x - mob.w * 0.4, mob.y - mob.h * 0.5, (w.id === 'bumperblade' ? 5 : 3), (w.id === 'bumperblade' ? '#ffd9a0' : '#eaf3ff'));
          hitAny = true;
        }
      }
      if (hitAny) {
        c.weaponCd = 1 / (w.rate * st.weaponRateMul);
        c.recoil = Math.min(1, c.recoil + 0.35);
        if (Math.random() < 0.6) SND.play(w.sfx || 'whoosh');
        /* 범퍼 칼날 전용 금속 베기 효과음 */
        if (w.id === 'bumperblade' && Math.random() < 0.75) ZRAudio.play('bladeSlice');
      }
      return;
    }
    if (c.ammo == null) c.ammo = st.weaponAmmo;
    var cl = c.curLayer || 0;
    var v = st.v, mount = weaponMount(v);
    var cosA = Math.cos(c.ang), sinA = Math.sin(c.ang);
    var px = c.x + mount.x * cosA - mount.y * sinA;
    var py = c.y + mount.x * sinA + mount.y * cosA;
    var range = w.range;
    var best = null, bestD = 1e9, farZ = null, farX = -1e9;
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
      if (z.x > c.x + 50 && z.x < c.x + range && z.x > farX) { farX = z.x; farZ = z; }
    }
    var aimZ = (w.kind === 'laser' && farZ) ? farZ : best;
    if (aimZ) {
      var bt = ZTYPES[aimZ.type];
      var tx = aimZ.cling ? aimZ.clingX : aimZ.x;
      var ty = aimZ.cling ? aimZ.clingY : (aimZ.y - bt.h * (w.kind === 'laser' ? 0.35 : 0.62));
      var aim = Math.atan2(ty - py, tx - px);
      var rel = clamp(angNorm(aim - c.ang), w.kind === 'laser' ? -0.85 : -1.2, w.kind === 'laser' ? 0.5 : 1.05);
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
    if (w.kind === 'laser') {
      /* 레이저 캐논(앞좌석 지붕 포탑): 직선 광선으로 일직선 위 좀비를 관통해 지속 피해 */
      if (!manual && bestD > range + 26) return;
      if (!best && !manual) return;
      S.laserOn = true;
      c.ammo = Math.max(0, c.ammo - dt * (w.drain || 13));
      var ldx = Math.cos(S.aimWorld), ldy = Math.sin(S.aimWorld);
      var lx0 = px + ldx * (mount.barrel + 8), ly0 = py + ldy * (mount.barrel + 8);
      var maxLen = range;
      /* 지면에 닿으면 빔 끝 */
      for (var gd = 16; gd <= maxLen; gd += 14) {
        var gx2 = lx0 + ldx * gd, gy2 = ly0 + ldy * gd;
        var gyL = layerY(cl, gx2);
        if (!isNaN(gyL) && gy2 >= gyL) { maxLen = gd; break; }
      }
      /* 장애물에 닿으면 그 앞에서 멈추고 장애물을 태운다 */
      var obsHit = null, obsLen = maxLen;
      for (var lo = 0; lo < S.obstacles.length; lo++) {
        var lob = S.obstacles[lo];
        if (lob.broken || (lob.layer || 0) !== cl) continue;
        var ox1 = lob.x - lob.w * 0.5, ox2 = lob.x + lob.w * 0.5, oy1 = lob.y - lob.h, oy2 = lob.y + 4;
        var tmin = 0, tmax = obsLen, hitBox = true;
        if (Math.abs(ldx) < 1e-6) { if (lx0 < ox1 || lx0 > ox2) hitBox = false; }
        else { var ta = (ox1 - lx0) / ldx, tb = (ox2 - lx0) / ldx; if (ta > tb) { var tw = ta; ta = tb; tb = tw; } tmin = Math.max(tmin, ta); tmax = Math.min(tmax, tb); if (tmin > tmax) hitBox = false; }
        if (hitBox) {
          if (Math.abs(ldy) < 1e-6) { if (ly0 < oy1 || ly0 > oy2) hitBox = false; }
          else { var tc = (oy1 - ly0) / ldy, td = (oy2 - ly0) / ldy; if (tc > td) { var tw2 = tc; tc = td; td = tw2; } tmin = Math.max(tmin, tc); tmax = Math.min(tmax, td); if (tmin > tmax) hitBox = false; }
        }
        if (hitBox && tmin < obsLen) { obsLen = tmin; obsHit = lob; }
      }
      if (obsHit) maxLen = Math.max(0, obsLen);
      var dpsL = w.dmg * st.weaponDmgMul;
      var lhit = 0;
      for (var lzi = 0; lzi < S.zombies.length; lzi++) {
        var lz = S.zombies[lzi];
        if (!lz.alive || (lz.layer || 0) !== cl) continue;
        var lzt = ZTYPES[lz.type];
        var lzx = lz.cling ? lz.clingX : lz.x, lzy = (lz.cling ? lz.clingY : lz.y - lzt.h * 0.55);
        var lhitZ = false;
        if (!lz.cling) {
          /* 몸통 상·중·하 3점 검사: 레이저 빔이 좀비 몸에 닿는지 (관통) */
          var lpts = [0.8, 0.55, 0.3];
          for (var lp = 0; lp < 3 && !lhitZ; lp++) {
            var lpy = lz.y - lzt.h * lpts[lp];
            var rx = lzx - lx0, ry = lpy - ly0;
            var proj = rx * ldx + ry * ldy;
            if (proj < -lzt.r || proj > maxLen + lzt.r) continue;
            if (Math.abs(-rx * ldy + ry * ldx) <= lzt.r + 6) lhitZ = true;
          }
        } else {
          var rxc = lzx - lx0, ryc = lzy - ly0;
          var projc = rxc * ldx + ryc * ldy;
          if (projc > -lzt.r && projc < maxLen + lzt.r && Math.abs(-rxc * ldy + ryc * ldx) <= lzt.r + 6) lhitZ = true;
        }
        if (lhitZ) {
          damageZombie(lz, dpsL * dt, 'laser');
          lhit++;
          if (Math.random() < dt * 26) {
            spawnSpark(lzx - ldx * lzt.r * 0.5 + (Math.random() - 0.5) * 10, lzy + (Math.random() - 0.5) * lzt.h * 0.4, 2, '#ff9fb6');
            spawnSmoke(lzx, lzy, -ldx * 30 + (Math.random() - 0.5) * 20, -30 - Math.random() * 30, 4 + Math.random() * 3, 0.3, 'rgba(120,100,110,');
          }
        }
      }
      if (obsHit) damageObstacle(obsHit, dpsL * dt * 0.55);
      S.laserBeam = { x0: lx0, y0: ly0, x1: lx0 + ldx * maxLen, y1: ly0 + ldy * maxLen, layer: cl, hit: lhit };
      c.recoil = Math.max(c.recoil, 0.15);
      addShake(1.5, -ldx, -ldy * 0.5);
      if (lhit && Math.random() < dt * 8) spawnSpark(lx0 + ldx * maxLen, ly0 + ldy * maxLen, 3, '#ffb8cc');
      S.laserSfxT = (S.laserSfxT || 0) - dt;
      if (S.laserSfxT <= 0) { S.laserSfxT = 0.12; ZRAudio.play('laser'); }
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
      var pel = w.pellets || 1;
      for (var pj = 0; pj < pel; pj++) {
        var pa = S.aimWorld + (Math.random() - 0.5) * w.spread * 2;
        S.projectiles.push({ kind: 'bullet', layer: cl, x: mx, y: my, vx: Math.cos(pa) * w.projSpeed + c.vx * 0.35, vy: Math.sin(pa) * w.projSpeed, life: w.range / w.projSpeed + 0.08, dmg: dmg });
      }
      c.muzzle = Math.max(c.muzzle, 1); c.recoil = Math.min(1, c.recoil + (w.spin ? 0.1 : (w.id === 'shotgun' ? 0.55 : 0.3)));
      SND.play('gun');
      spawnMuzzleFlash(mx, my, S.aimWorld, w.id === 'shotgun' ? 1.8 : (w.spin ? 0.9 : 1.15));
      ZRAudio.play(w.id === 'shotgun' ? 'shotgun' : (w.spin ? 'vulcan' : 'rifle'));
      if (w.id === 'shotgun') addShake(2.4, -Math.cos(c.ang), -0.4);
      if (w.spin) { if (Math.random() < 0.7) spawnCasing(mx, my); c.vulcanSpin = (c.vulcanSpin || 0) + 0.6; }
      else if (w.id === 'shotgun') { spawnCasing(mx, my); spawnMuzzleSmoke(mx, my, dirA, 3); }
    } else if (w.kind === 'shell') {
      S.projectiles.push({ kind: 'shell', layer: cl, x: mx, y: my, vx: Math.cos(dirA) * w.projSpeed + c.vx * 0.5, vy: Math.sin(dirA) * w.projSpeed, life: 1.7, dmg: dmg, aoe: w.aoe, grav: 420 });
      c.muzzle = 1.6; c.recoil = 1; c.vx -= Math.cos(dirA) * 95; c.vy -= Math.sin(dirA) * 40;
      addShake(6, -Math.cos(dirA), -0.5);
      SND.play('cannon'); ZRAudio.play('cannon');
      spawnMuzzleFlash(mx, my, dirA, 2.6);
      spawnMuzzleSmoke(mx, my, dirA, 9);
      spawnSpark(mx, my, 6, '#ffcf6a');
      addParticle({ type: 'ring', x: mx, y: my, vx: 0, vy: 0, life: 0.22, maxLife: 0.22, r0: 34, color: '#ffd88a', size: 2.6, grav: 0, drag: 0 });
    } else if (w.kind === 'missile') {
      S.projectiles.push({ kind: 'missile', layer: cl, x: mx, y: my, vx: Math.cos(dirA) * w.projSpeed + c.vx * 0.5, vy: Math.sin(dirA) * w.projSpeed - 140, life: 3.2, dmg: dmg, aoe: w.aoe, target: best ? S.zombies.indexOf(best) : -1, speed: 700, trailT: 0 });
      c.muzzle = 1.2; c.recoil = 0.7; c.vx -= Math.cos(dirA) * 40; c.vy -= 20;
      addShake(3.4, -Math.cos(dirA), -0.3);
      SND.play('missile'); ZRAudio.play('rocket');
      spawnMuzzleFlash(mx, my, dirA, 1.7);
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
    o.wob = 1; o.hitFlash = 0.13;
    if (Math.random() < 0.35) spawnSpark(o.x + (Math.random() - 0.5) * o.w * 0.5, o.y - o.h * (0.3 + Math.random() * 0.5), 2, '#ffe0a0');
    if (o.hp <= 0) breakObstacle(o, (S.car && S.car.vx) || 0);
  }
  function breakObstacle(o, carVx) {
    if (o.broken) return;
    o.broken = true;
    var k = OBST_KINDS[o.kind] || OBST_KINDS.crate;
    var cx = o.x, cy = o.y - o.h * 0.5;
    var hardO = (o.kind === 'wreck' || o.kind === 'barricade' || o.kind === 'steel');
    var kind = o.kind === 'crate' ? 'wood' : (o.kind === 'drum' ? 'drum' : (hardO ? 'metal' : 'scrap'));
    spawnDebris(cx, cy, kind, o.kind === 'wire' ? 10 : (hardO ? 20 : 14), -Math.sign(carVx || 1));
    if (hardO) {
      spawnSpark(cx, cy, 16, '#ffe0a0');
      for (var hj = 0; hj < 5; hj++) spawnSmoke(cx + (Math.random() - 0.5) * 34, cy, (Math.random() - 0.5) * 130, -50 - Math.random() * 70, 11 + Math.random() * 8, 0.8, 'rgba(90,86,96,');
      addShake(8.5, -Math.sign(carVx || 1), -0.4); hitStop(30);
      spawnExplosionFx(cx, cy, 52);
      addText(cx, cy - 26, 'SMASH!', '#ffe27a', 16);
      ZRAudio.play('smash');
    } else if (o.kind === 'drum') {
      spawnSpark(cx, cy, 12, '#ffb84a');
      for (var i = 0; i < 4; i++) spawnSmoke(cx + (Math.random() - 0.5) * 20, cy, (Math.random() - 0.5) * 80, -60 - Math.random() * 60, 9 + Math.random() * 8, 0.7, 'rgba(90,86,96,');
      addShake(8, -Math.sign(carVx || 1), -0.5); hitStop(26);
      spawnExplosionFx(cx, cy, 46);
      for (var df = 0; df < 8; df++) { var da2 = Math.random() * TAU, ds = 90 + Math.random() * 240; addParticle({ type: 'flame', x: cx, y: cy, vx: Math.cos(da2) * ds, vy: Math.sin(da2) * ds - 50, life: 0.28 + Math.random() * 0.2, maxLife: 0.48, size: 9 + Math.random() * 8, grav: -110, drag: 2.2 }); }
      addText(cx, cy - 26, 'BOOM!', '#ffb066', 16);
      ZRAudio.play('drum');
    } else if (o.kind === 'wire') spawnSpark(cx, cy, 8, '#e8eef8');
    else { for (var j = 0; j < 4; j++) spawnDust(cx + (Math.random() - 0.5) * 30, o.y, (Math.random() - 0.5) * 60); }
    addShake(hardO ? 8 : 4, -Math.sign(carVx || 1), -0.3);
    ZRAudio.play((o.kind === 'wire' || hardO) ? 'crashMetal' : 'crate');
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
      if (o.hitFlash > 0) o.hitFlash = Math.max(0, o.hitFlash - dt);
      if ((o.layer || 0) !== cl) continue;
      if (Math.abs(o.x - c.x) > 520) continue;
      var top = o.y - o.h;
      if (carBottom > top + 2 && carBottom < o.y + 30 && Math.abs(o.x - c.x) < v.len * 0.5 + o.w * 0.42 && o.cd <= 0) {
        var relSpeed = Math.abs(c.vx);
        var side = o.x >= c.x ? 'front' : 'rear';
        o.cd = 0.28;
        if (relSpeed > 85) {
          var odmg = (st.hitPower * 0.9 + 18) * (0.6 + relSpeed / 450) * (side === 'front' ? (1 + 0.08 * st.armor.front) : 1);
          var okk = OBST_KINDS[o.kind] || OBST_KINDS.crate;
          if (okk.hard) odmg *= clamp(st.hitPower / okk.req, 0.18, 1);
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
          spawnSpark(p.x, p.y, 4, '#ffd23d'); SND.play('pickup'); ZRAudio.play('coin');
        } else if (p.kind === 'gem') {
          p.taken = true; S.run.minerals++; S.run.coins += p.val;
          addText(p.x, p.y - 12, '💎 +' + p.val, '#8de6ff', 15);
          spawnSpark(p.x, p.y, 8, '#8de6ff'); SND.play('pickup'); ZRAudio.play('gem');
        } else if (p.kind === 'fuel') {
          if (c.fuel < st.fuelMax * 0.995) {
            p.taken = true;
            c.fuel = Math.min(st.fuelMax, c.fuel + st.fuelMax * p.val);
            addText(p.x, p.y - 14, '⛽ +연료! (' + Math.round(p.val * 100) + '%)', '#7dffb0', 16);
            spawnSpark(p.x, p.y, 10, '#7dffb0'); SND.play('shield'); ZRAudio.play('fuel');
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
    /* 최종 스테이지: 대피소 게이트·구조 헬기가 다가오는 게 보이도록 마지막 50m 구간에서 카메라를 앞으로 미리 돌린다 */
    if (ST && ST.meta && ST.meta.final && (S.mode === 'running' || S.mode === 'ended') && c.x > ST.goalX - 1500) {
      var aheadB = clamp((c.x - (ST.goalX - 1500)) / 1500, 0, 1);
      look = Math.max(look, lerp(-90, 330, aheadB * aheadB * (3 - 2 * aheadB)));
    }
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
    /* zr12: 미세 히트스톱 — 대형 좀비·보스·드럼통 폭발 순간 짧게 프레임을 멈춰 묵직한 타격감 */
    if (S.hitStop > 0) {
      S.hitStop = Math.max(0, S.hitStop - dt);
      S.time += dt;
      if (S.cam.shake > 0) S.cam.shake = Math.max(0, S.cam.shake - dt * (18 + S.cam.shake * 4));
      updateParticles(dt * 0.3);
      ZRAudio.tick(dt);
      S.hudT -= dt; if (S.hudT <= 0) { updateHud(); S.hudT = 0.08; }
      return;
    }
    S.time += dt;
    if (S.cam.shake > 0) S.cam.shake = Math.max(0, S.cam.shake - dt * (18 + S.cam.shake * 4));
    if (S.comboT > 0) { S.comboT = Math.max(0, S.comboT - dt); if (S.comboT <= 0) S.combo = 0; }
    if (S.comboPop > 0) S.comboPop = Math.max(0, S.comboPop - dt * 5);
    for (var ski = S.skids.length - 1; ski >= 0; ski--) { S.skids[ski].life -= dt; if (S.skids[ski].life <= 0) S.skids.splice(ski, 1); }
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
    if (S.mode === 'ended' && S.endingPending) {
      S.endDelay -= dt;
      if (S.endDelay <= 0) {
        var epend = S.endingPending; S.endingPending = null;
        showEnding(epend.distM, epend.total, epend.earnCoins);
        renderPanel(); updateHud();
      }
    }
    if (S.mode === 'ended' && (S.endingActive || S.endingPending) && S.car) {
      S.endFxT = (S.endFxT == null ? 0 : S.endFxT) - dt;
      if (S.endFxT <= 0) {
        S.endFxT = 0.30 + Math.random() * 0.26;
        burstFireworks(S.car.x + (Math.random() - 0.30) * 1100, S.car.y - 220 - Math.random() * 300);
      }
    }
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

  /* ── zr12: 스테이지 대기 연출 — 햇빛 광선 · 먼 사막 메사 · 원경 스카이라인 · 색보정 ── */
  function drawSunRays(ctx, t) {
    var wx = curWeather(), atm = stageAtmo();
    if (wx.id === 'snow' || wx.id === 'rain') return;
    var sx = (wx.celestial === 'moon') ? W * 0.77 : W * 0.74, sy = (wx.celestial === 'moon') ? 92 : 176;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < 7; i++) {
      var a = -Math.PI * 0.5 + (i - 3) * 0.19 + Math.sin(t * 0.23 + i * 1.7) * 0.035;
      var wdt = 0.045 + 0.03 * Math.abs(Math.sin(i * 2.3 + t * 0.17));
      var len = 620 + (i % 3) * 90;
      var a0 = a - wdt, a1 = a + wdt;
      var flick = 0.72 + 0.28 * Math.sin(t * 0.4 + i * 1.9);
      var g = ctx.createLinearGradient(sx, sy, sx + Math.cos(a) * len, sy + Math.sin(a) * len);
      g.addColorStop(0, 'rgba(' + atm.sun + ',0)');
      g.addColorStop(0.14, 'rgba(' + atm.sun + ',' + (atm.rayA * flick).toFixed(3) + ')');
      g.addColorStop(0.55, 'rgba(' + atm.sun + ',' + (atm.rayA * 0.32).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(' + atm.sun + ',0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(a0) * len, sy + Math.sin(a0) * len);
      ctx.lineTo(sx + Math.cos(a1) * len, sy + Math.sin(a1) * len);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  /* 먼 사막 메사 + 능선: 두 겹 원경으로 대기 원근법(멀수록 하늘색으로 씻김) */
  function drawFarMesas(ctx, camx, t) {
    var wx = curWeather(), atm = stageAtmo();
    var soft = (wx.id === 'snow' || wx.id === 'rain') ? 0.55 : 1;
    var sp1 = 900, off1 = -((camx * 0.030) % sp1); if (off1 > 0) off1 -= sp1;
    ctx.save();
    ctx.globalAlpha = 0.5 * soft;
    ctx.fillStyle = atm.mesa2;
    for (var t1 = 0; t1 < 2; t1++) {
      var ox1 = off1 + t1 * sp1;
      ctx.beginPath(); ctx.moveTo(ox1 - 20, 398);
      for (var x1 = 0; x1 <= sp1; x1 += 18) {
        var u1 = (ox1 + x1) * 0.0042;
        var y1 = 344 - 44 * Math.pow(Math.abs(Math.sin(u1 * 1.7 + 0.6)), 0.7) - 22 * Math.sin(u1 * 3.1 + 1.9) - 9 * Math.sin(u1 * 7.3);
        ctx.lineTo(ox1 + x1, y1);
      }
      ctx.lineTo(ox1 + sp1 + 20, 398); ctx.closePath(); ctx.fill();
    }
    var sp2 = 1240, off2 = -((camx * 0.058) % sp2); if (off2 > 0) off2 -= sp2;
    ctx.globalAlpha = 0.8 * soft;
    var mesas = [[60, 86, 34], [330, 120, 46], [640, 70, 28], [880, 150, 52], [1120, 90, 36]];
    for (var t2 = 0; t2 < 2; t2++) {
      var ox2 = off2 + t2 * sp2;
      for (var mi = 0; mi < mesas.length; mi++) {
        var mm = mesas[mi], mx = ox2 + mm[0], mw = mm[1], mh = mm[2] + 26;
        if (mx > W + 60 || mx + mw < -60) continue;
        ctx.fillStyle = atm.mesa;
        ctx.beginPath();
        ctx.moveTo(mx, 398);
        ctx.lineTo(mx + 14, 398 - mh * 0.55);
        ctx.lineTo(mx + 26, 398 - mh);
        ctx.lineTo(mx + mw * 0.42, 398 - mh * 1.06);
        ctx.lineTo(mx + mw * 0.55, 398 - mh * 0.90);
        ctx.lineTo(mx + mw * 0.72, 398 - mh);
        ctx.lineTo(mx + mw - 20, 398 - mh * 0.62);
        ctx.lineTo(mx + mw, 398);
        ctx.closePath(); ctx.fill();
        /* 석양에 물든 층리 하이라이트 */
        ctx.fillStyle = 'rgba(' + atm.sun + ',0.16)';
        ctx.fillRect(mx + 30, 398 - mh * 1.02, mw * 0.42, 2.2);
        ctx.fillRect(mx + 26, 398 - mh * 0.74, mw * 0.62, 1.6);
      }
    }
    ctx.restore();
    /* 대기 원근 안개 띠 */
    var fg = ctx.createLinearGradient(0, 290, 0, 404);
    fg.addColorStop(0, 'rgba(' + atm.top + ',0)');
    fg.addColorStop(1, 'rgba(' + atm.top + ',' + (0.22 * soft).toFixed(2) + ')');
    ctx.fillStyle = fg; ctx.fillRect(0, 290, W, 116);
  }

  /* 아주 먼 폐허 스카이라인 (2겹 패럴랙스 깊이감) */
  function drawFarSkylineFar(ctx, camx, t) {
    var wx = curWeather(), span = CITY.span;
    var off = -((camx * 0.052) % span); if (off > 0) off -= span;
    var baseY = 386;
    ctx.save();
    ctx.globalAlpha = 0.34;
    for (var tile = 0; tile < 2; tile++) {
      var ox = off + tile * span;
      for (var i = 0; i < CITY.arr.length; i++) {
        var b = CITY.arr[i], bx = ox + b.x * 0.92, bw = b.w * 0.92, bh = b.h * 0.72, top = baseY - bh;
        if (bx > W + 30 || bx + bw < -30) continue;
        ctx.fillStyle = wx.far;
        ctx.fillRect(bx, top, bw, bh);
        if (b.broken) { ctx.beginPath(); ctx.moveTo(bx + bw * 0.72, top); ctx.lineTo(bx + bw, top + 13); ctx.lineTo(bx + bw, top); ctx.closePath(); ctx.fill(); }
        if (b.ant) ctx.fillRect(bx + bw * 0.5, top - 16, 1.6, 16);
      }
    }
    ctx.restore();
  }

  /* 스테이지별 색보정(소프트라이트) + 지평선 안개 */
  function drawStageTint(ctx) {
    var atm = stageAtmo(), wx = curWeather();
    ctx.save();
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(' + atm.top + ',' + atm.topA.toFixed(2) + ')');
    g.addColorStop(0.55, 'rgba(' + atm.tint + ',' + (atm.tintA * 0.5).toFixed(2) + ')');
    g.addColorStop(1, 'rgba(' + atm.bot + ',' + atm.botA.toFixed(2) + ')');
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
    var fg = ctx.createLinearGradient(0, 320, 0, 430);
    fg.addColorStop(0, 'rgba(' + atm.fog + ',0)');
    fg.addColorStop(1, 'rgba(' + atm.fog + ',' + (atm.fogA * (wx.snowFx || wx.rainFx ? 0.5 : 1)).toFixed(2) + ')');
    ctx.fillStyle = fg; ctx.fillRect(0, 320, W, 112);
    ctx.restore();
  }

  var DUSTFX = (function () {
    var r = makeRng(3377), a = [];
    for (var i = 0; i < 46; i++) a.push({ x: r() * W, y: r() * H, s: 0.7 + r() * 2.1, sp: 8 + r() * 26, ph: r() * TAU, dep: 0.15 + r() * 0.55 });
    return a;
  })();
  /* 화면을 떠다니는 먼지·불티 (원근감 있는 대기 입자) */
  function drawAmbientDust(ctx, t) {
    var wx = curWeather(), atm = stageAtmo();
    var snowOrRain = wx.id === 'snow' || wx.id === 'rain';
    ctx.save();
    for (var i = 0; i < DUSTFX.length; i++) {
      var d = DUSTFX[i];
      var dx = ((d.x - t * d.sp - S.cam.x * d.dep * 0.3) % (W + 60) + W + 60) % (W + 60) - 30;
      var dy = ((d.y + Math.sin(t * 0.55 + d.ph) * 28 - S.cam.y * d.dep * 0.12) % (H + 40) + H + 40) % (H + 40) - 20;
      var tw = 0.5 + 0.5 * Math.abs(Math.sin(t * 1.1 + d.ph));
      if (wx.id === 'night') ctx.fillStyle = 'rgba(255,170,90,' + (0.22 * tw).toFixed(2) + ')';
      else if (snowOrRain) ctx.fillStyle = 'rgba(230,240,255,' + (0.14 * tw).toFixed(2) + ')';
      else ctx.fillStyle = 'rgba(' + atm.top + ',' + (0.26 * tw).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(dx, dy, d.s * (snowOrRain ? 0.7 : 1), 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  /* 고속·부스트 시 속도선 (하늘 영역에만 — 지면·차량을 가리지 않는다) + 부스트 시안 비네트 */
  function drawSpeedFx(ctx, t) {
    var c = S.car, st = S.stats;
    if (!c || !st || S.mode !== 'running' || S.shopPaused) return;
    var spd = Math.abs(c.vx), mx = st.maxSpeed;
    var f = clamp((spd / mx - 0.78) / 0.35, 0, 1);
    if (c.boosting) f = Math.max(f, 0.85);
    if (f <= 0.02) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    var seed = Math.floor(t * 24);
    for (var i = 0; i < 14; i++) {
      var r1 = hash1(seed * 1.37 + i * 7.1), r2 = hash1(seed * 0.71 + i * 3.3 + 5), r3 = hash1(seed * 0.37 + i * 1.9 + 2);
      var y0 = 8 + r1 * 118;
      var x0 = W * (0.15 + r2 * 0.85) - ((t * (240 + 260 * f) * (0.6 + r3)) % 200);
      var len = (26 + r1 * 70) * (0.45 + f);
      var a = (0.08 + 0.20 * f) * (0.4 + r2 * 0.6);
      ctx.strokeStyle = c.boosting ? 'rgba(150,225,255,' + a.toFixed(3) + ')' : 'rgba(255,240,210,' + a.toFixed(3) + ')';
      ctx.lineWidth = 1.1 + r1 * 1.5;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + len, y0 + (r3 - 0.5) * 3); ctx.stroke();
    }
    if (c.boosting) {
      var bg2 = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.86);
      bg2.addColorStop(0, 'rgba(120,210,255,0)');
      bg2.addColorStop(1, 'rgba(120,210,255,' + (0.16 + 0.05 * Math.sin(t * 18)).toFixed(3) + ')');
      ctx.fillStyle = bg2; ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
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
    /* 송전탑 실루엣 (원경 폐허 사이) */
    var pspan = 1500, poff = -((camx * 0.16) % pspan); if (poff > 0) poff -= pspan;
    for (var tileP = 0; tileP < 2; tileP++) {
      for (var pi2 = 0; pi2 < 3; pi2++) {
        var px0 = poff + tileP * pspan + pi2 * 520 + 140;
        if (px0 < -80 || px0 > W + 80) continue;
        var pbY = 382, ph2 = 118;
        ctx.strokeStyle = wx.far; ctx.fillStyle = wx.far; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(px0 - 20, pbY); ctx.lineTo(px0 - 3, pbY - ph2); ctx.moveTo(px0 + 20, pbY); ctx.lineTo(px0 + 3, pbY - ph2);
        ctx.moveTo(px0 - 13, pbY - ph2 * 0.36); ctx.lineTo(px0 + 13, pbY - ph2 * 0.36);
        ctx.moveTo(px0 - 9, pbY - ph2 * 0.66); ctx.lineTo(px0 + 9, pbY - ph2 * 0.66);
        ctx.stroke();
        ctx.fillRect(px0 - 17, pbY - ph2 * 0.4, 34, 3); ctx.fillRect(px0 - 12, pbY - ph2 * 0.7, 24, 3);
        ctx.fillRect(px0 - 1, pbY - ph2 - 14, 2, 16);
        /* 처진 전선 */
        ctx.strokeStyle = wx.farRim; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(px0 - 16, pbY - ph2 * 0.4); ctx.quadraticCurveTo(px0 - 160, pbY - ph2 * 0.34, px0 - 300, pbY - ph2 * 0.38); ctx.stroke();
      }
    }
    /* 연기 기둥 */
    for (var sm = 0; sm < 2; sm++) {
      var smx = W * (0.22 + sm * 0.42) - ((camx * 0.05 + sm * 170) % (W * 1.2)) + W * 0.1;
      if (smx < -60 || smx > W + 60) continue;
      for (var sp2 = 0; sp2 < 5; sp2++) {
        var sy2 = 300 - sp2 * 34 - ((t * 9 + sp2 * 17) % 34);
        ctx.fillStyle = 'rgba(40,34,52,' + (0.16 - sp2 * 0.025).toFixed(2) + ')';
        ctx.beginPath(); ctx.ellipse(smx + Math.sin(t * 0.6 + sp2 * 1.3) * 14 + sp2 * 9, sy2, 14 + sp2 * 6, 10 + sp2 * 4, 0, 0, TAU); ctx.fill();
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
        var kind = Math.floor(hash1(i * 5.9 + 2) * 8);
        if (kind === 7) kind = 0;
        if (wx.id === 'day' && kind === 3) kind = 4;
        if (wx.id !== 'day' && kind === 4) kind = 0;
        ctx.save(); ctx.translate(ix, baseY);
        if (kind === 0) drawDeadTreeShape(ctx, 1.15 + hash1(i) * 0.5, wx.near);
        else if (kind === 5) {
          /* 녹슨 전봇대 + 처진 전선 */
          var ph5 = 118 + hash1(i * 1.9) * 26;
          ctx.fillStyle = wx.near; ctx.fillRect(-4, -ph5, 8, ph5);
          ctx.fillRect(-30, -ph5 + 12, 60, 5); ctx.fillRect(-22, -ph5 + 28, 44, 4);
          ctx.fillStyle = 'rgba(' + wx.lamp + ',0.20)'; ctx.fillRect(-30, -ph5 + 11, 60, 1.4);
          ctx.fillStyle = wx.near;
          for (var ins = -1; ins <= 1; ins += 2) { ctx.beginPath(); ctx.arc(ins * 24, -ph5 + 9, 3.6, 0, TAU); ctx.fill(); }
          ctx.strokeStyle = wx.near; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(24, -ph5 + 8); ctx.quadraticCurveTo(110, -ph5 + 40, 205, -ph5 + 10); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(-24, -ph5 + 8); ctx.quadraticCurveTo(-110, -ph5 + 36, -205, -ph5 + 12); ctx.stroke();
          ctx.strokeStyle = 'rgba(' + wx.lamp + ',0.16)'; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.moveTo(-3, -ph5 + 2); ctx.lineTo(-3, -6); ctx.stroke();
        } else if (kind === 6) {
          /* 기울어진 도로 표지판 실루엣 */
          var tilt = (hash1(i * 3.7) - 0.5) * 0.45;
          ctx.save(); ctx.rotate(tilt);
          ctx.fillStyle = wx.near; ctx.fillRect(-3, -96, 6, 96);
          ctx.fillStyle = wx.near; rr(ctx, -38, -134, 76, 40, 6); ctx.fill();
          ctx.fillStyle = 'rgba(' + wx.lamp + ',0.26)';
          ctx.beginPath(); ctx.moveTo(-16, -114); ctx.lineTo(10, -114); ctx.lineTo(10, -122); ctx.lineTo(24, -110); ctx.lineTo(10, -98); ctx.lineTo(10, -106); ctx.lineTo(-16, -106); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = 'rgba(' + wx.lamp + ',0.14)'; ctx.lineWidth = 1.6; rr(ctx, -38, -134, 76, 40, 6); ctx.stroke();
          ctx.restore();
        } else if (kind === 1) {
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
          /* 부서진 옥상 지붕 + 림 라이트 */
          ctx.beginPath(); ctx.moveTo(-46, -70); ctx.lineTo(-20, -84); ctx.lineTo(-4, -74); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = 'rgba(' + wx.lamp + ',0.20)'; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(-40, -70); ctx.lineTo(-22, -70); ctx.lineTo(-16, -92); ctx.lineTo(6, -88); ctx.stroke();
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

  /* ── 최종 스테이지 도착 지점: 대형 군사 대피소 게이트 + 대기 중인 구조 헬기 ── */
  function drawFinalBase(ctx, t) {
    if (!ST) return;
    var gx = ST.goalX;
    if (gx + 1400 < S.cam.x - 40 || gx - 640 > S.cam.x + W + 40) return;
    var gy = groundAt(gx);
    var tx = gx - 16, ty = groundAt(tx);          /* 게이트 아치 중심 */
    /* 결승선 글로우 (게이트 입구) */
    var glow = 0.55 + 0.35 * Math.sin(t * 4);
    ctx.save();
    ctx.shadowColor = '#5dff9a'; ctx.shadowBlur = 20;
    ctx.fillStyle = 'rgba(140,255,190,' + (0.55 + glow * 0.35).toFixed(2) + ')';
    ctx.fillRect(gx - 5, gy - 156, 10, 158);
    ctx.restore();
    ctx.fillStyle = 'rgba(90,255,160,.2)'; ctx.fillRect(gx - 620, gy - 7, 1620, 8);
    /* 기지 활주로 & 외곽 철책 (도착 20m 전부터 보이도록 목표선 앞에서 시작) */
    ctx.fillStyle = 'rgba(24,34,30,.5)'; ctx.fillRect(gx - 620, gy - 5, 1620, 6);
    for (var fx = Math.floor((gx - 620) / 64) * 64; fx < gx + 1000; fx += 64) {
      if (fx > tx - 162 && fx < tx + 150) continue;
      if (fx + 64 < gx - 620) continue;
      var fgy = groundAt(fx);
      ctx.fillStyle = '#1a2433'; ctx.fillRect(fx, fgy - 58, 6, 58);
      ctx.strokeStyle = 'rgba(160,180,215,.45)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(fx, fgy - 52); ctx.lineTo(fx + 64, fgy - 52); ctx.moveTo(fx, fgy - 34); ctx.lineTo(fx + 64, fgy - 34); ctx.moveTo(fx, fgy - 16); ctx.lineTo(fx + 64, fgy - 16); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(fx + 2, fgy - 58); ctx.lineTo(fx + 12, fgy - 50); ctx.stroke();
      ctx.fillStyle = 'rgba(255,207,61,.9)'; ctx.fillRect(fx - 1, fgy - 63, 8, 6);
    }
    /* ── 대형 대피소 게이트: 활짝 열린 아치형 입구 (차가 그대로 돌진해 들어간다) ── */
    var openL = tx - 92, openR = tx + 76, openW = openR - openL, th = 232;
    var ig = ctx.createLinearGradient(0, ty - th, 0, ty);
    ig.addColorStop(0, '#0a1c1a'); ig.addColorStop(0.55, '#12362e'); ig.addColorStop(1, '#1f5a46');
    ctx.fillStyle = ig; ctx.fillRect(openL, ty - th + 10, openW, th - 10);
    ctx.save(); ctx.beginPath(); ctx.rect(openL, ty - th + 10, openW, th - 10); ctx.clip();
    ctx.strokeStyle = 'rgba(140,255,190,.22)'; ctx.lineWidth = 2;
    for (var ili = 0; ili < 4; ili++) { var ily = ty - 8 - ili * 34; ctx.beginPath(); ctx.moveTo(openL + ili * 10, ily); ctx.lineTo(openR - ili * 10, ily); ctx.stroke(); }
    for (var ilt = 0; ilt < 3; ilt++) { var ltx = openL + openW * (0.22 + ilt * 0.28); ctx.fillStyle = 'rgba(220,255,235,' + (0.55 + 0.3 * Math.sin(t * 5 + ilt)).toFixed(2) + ')'; ctx.fillRect(ltx - 14, ty - th + 24, 28, 5); }
    ctx.restore();
    /* 좌우 타워 */
    for (var s = 0; s < 2; s++) {
      var sx0 = s ? openR : openL - 62;
      var tw = 62;
      var tg = ctx.createLinearGradient(sx0, 0, sx0 + tw, 0);
      tg.addColorStop(0, '#3d4b60'); tg.addColorStop(0.5, '#60718b'); tg.addColorStop(1, '#2c3748');
      ctx.fillStyle = tg; ctx.fillRect(sx0, ty - th, tw, th);
      ctx.strokeStyle = '#0c1018'; ctx.lineWidth = 3; ctx.strokeRect(sx0, ty - th, tw, th);
      ctx.fillStyle = '#223045'; ctx.fillRect(sx0 - 7, ty - th - 10, tw + 14, 16);
      ctx.fillStyle = '#e8b62a'; for (var hh = 0; hh < 4; hh++) ctx.fillRect(sx0 + 5 + hh * 14, ty - 20, 7, 12);
      ctx.fillStyle = 'rgba(255,220,130,.9)';
      for (var ww = 0; ww < 3; ww++) { ctx.fillRect(sx0 + 12 + ww * 16, ty - th + 44 + (ww % 2) * 50, 9, 16); ctx.fillRect(sx0 + 12 + ww * 16, ty - th + 126 + (ww % 2) * 40, 9, 16); }
    }
    /* 활짝 열린 장갑문 두 짝 */
    ctx.fillStyle = '#33445c'; ctx.strokeStyle = '#0c1018'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(openL, ty - th + 10); ctx.lineTo(openL + 26, ty - th + 40); ctx.lineTo(openL + 26, ty - 12); ctx.lineTo(openL, ty); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(openR, ty - th + 10); ctx.lineTo(openR - 26, ty - th + 40); ctx.lineTo(openR - 26, ty - 12); ctx.lineTo(openR, ty); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#ffcf3d'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(openL + 3, ty - th + 44); ctx.lineTo(openL + 24, ty - th + 62); ctx.moveTo(openR - 3, ty - th + 44); ctx.lineTo(openR - 24, ty - th + 62); ctx.stroke();
    /* 상단 연결 빔 + 표지판 */
    ctx.fillStyle = '#2a384e'; ctx.fillRect(openL - 62, ty - th - 34, openW + 124, 30);
    ctx.strokeStyle = '#0c1018'; ctx.lineWidth = 3; ctx.strokeRect(openL - 62, ty - th - 34, openW + 124, 30);
    ctx.fillStyle = 'rgba(8,18,28,.95)'; rr(ctx, tx - 150, ty - th - 88, 300, 50, 8); ctx.fill();
    ctx.strokeStyle = '#9dffc2'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = '#d8ffe8'; ctx.font = '900 17px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('군사 대피소 · FINAL EVAC BASE', tx, ty - th - 72);
    ctx.fillStyle = '#ffe27a'; ctx.font = '900 11px ' + FONT;
    ctx.fillText('STAGE ' + STAGES.length + ' · ' + fmtNum(ST.goalM) + 'm · 🚁 구조 헬기 탈출', tx, ty - th - 52);
    /* 녹색 십자 엠블럼 (게이트 상단 빔) */
    ctx.fillStyle = '#0f6b48'; ctx.beginPath(); ctx.arc(tx - 8, ty - th - 8, 15, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#d8ffe8'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = '#d8ffe8'; ctx.fillRect(tx - 16, ty - th - 12, 16, 7); ctx.fillRect(tx - 11.5, ty - th - 17.5, 7, 18);
    /* 경광등 (점멸) */
    var blink = Math.sin(t * 7) > 0;
    ctx.fillStyle = blink ? '#ff4d5d' : '#5a1a22'; ctx.beginPath(); ctx.arc(openL - 36, ty - th - 42, 6, 0, TAU); ctx.arc(openR + 36, ty - th - 42, 6, 0, TAU); ctx.fill();
    /* 타워 조명 빔 */
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var li2 = 0; li2 < 2; li2++) {
      var lxv = li2 ? openR + 30 : openL - 30, lyv = ty - th - 2, dirL = li2 ? 1 : -1;
      var lga = 0.24 + 0.16 * Math.sin(t * 3.2 + li2 * 1.6);
      var lg = ctx.createLinearGradient(lxv, lyv, lxv + dirL * 120, lyv + 210);
      lg.addColorStop(0, 'rgba(190,255,220,' + lga.toFixed(2) + ')'); lg.addColorStop(1, 'rgba(190,255,220,0)');
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.moveTo(lxv - 8, lyv); ctx.lineTo(lxv + 8, lyv); ctx.lineTo(lxv + 120 + dirL * 80, ty + 4); ctx.lineTo(lxv + 120 - dirL * 90, ty + 4); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    /* ── 헬리패드 ── */
    var hx = gx + 392, hy0 = groundAt(hx);
    ctx.fillStyle = '#2a3a34'; ctx.beginPath(); ctx.ellipse(hx, hy0 - 3, 112, 20, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#ffd23d'; ctx.lineWidth = 4; ctx.setLineDash([18, 10]); ctx.beginPath(); ctx.ellipse(hx, hy0 - 3, 104, 17, 0, Math.PI, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.save(); ctx.translate(hx, hy0 - 4); ctx.scale(1, 0.36);
    ctx.fillStyle = '#e8f2ff'; ctx.font = '900 30px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('H', 0, 0);
    ctx.restore();
    /* ── 구조 헬기: 패드 위 호버링 ── */
    var hxB = hx, hy = hy0 - 124 + Math.sin(t * 1.9) * 7;
    ctx.save();
    ctx.translate(hxB, hy);
    ctx.rotate(Math.sin(t * 1.3) * 0.035);
    /* 꼬리 날개 & 테일 로터 */
    var tailX = -104, tailY = -16;
    ctx.strokeStyle = '#4c5b33'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-36, -4); ctx.lineTo(tailX, tailY); ctx.stroke();
    ctx.fillStyle = '#5d6d3b'; ctx.beginPath(); ctx.moveTo(-30, -10); ctx.lineTo(-86, -16); ctx.lineTo(-86, -3); ctx.lineTo(-30, 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#4c5b33'; ctx.beginPath(); ctx.moveTo(-100, -22); ctx.lineTo(-124, -32); ctx.lineTo(-112, -16); ctx.closePath(); ctx.fill();
    var tr = t * 34;
    ctx.save(); ctx.translate(tailX, tailY - 8);
    ctx.strokeStyle = 'rgba(215,228,240,.6)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (var tb = 0; tb < 2; tb++) { var ta = tr + tb * Math.PI / 2; ctx.beginPath(); ctx.moveTo(Math.cos(ta) * 24, Math.sin(ta) * 24); ctx.lineTo(-Math.cos(ta) * 24, -Math.sin(ta) * 24); ctx.stroke(); }
    ctx.fillStyle = '#1c2430'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, TAU); ctx.fill();
    ctx.restore();
    /* 착륙 스키드 */
    ctx.strokeStyle = '#171c26'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-34, 30); ctx.lineTo(50, 30); ctx.moveTo(-20, 14); ctx.lineTo(-20, 30); ctx.moveTo(32, 14); ctx.lineTo(32, 30); ctx.stroke();
    /* 동체 */
    var bg = ctx.createLinearGradient(0, -34, 0, 22);
    bg.addColorStop(0, '#8ea05c'); bg.addColorStop(0.5, '#5d6d3b'); bg.addColorStop(1, '#34401f');
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.moveTo(-44, 6); ctx.quadraticCurveTo(-40, -26, -6, -30); ctx.quadraticCurveTo(46, -34, 62, -6); ctx.quadraticCurveTo(66, 6, 46, 12); ctx.lineTo(-20, 14); ctx.quadraticCurveTo(-42, 14, -44, 6); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#141a10'; ctx.lineWidth = 2.6; ctx.stroke();
    /* 조종석 유리 */
    ctx.fillStyle = '#9fdcff'; ctx.beginPath(); ctx.moveTo(28, -24); ctx.quadraticCurveTo(50, -22, 58, -4); ctx.lineTo(30, -4); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#12202c'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.moveTo(34, -21); ctx.lineTo(43, -20); ctx.lineTo(38, -8); ctx.lineTo(32, -8); ctx.closePath(); ctx.fill();
    /* 도어 · 구호 표시 */
    ctx.fillStyle = 'rgba(10,16,10,.35)'; ctx.fillRect(-6, -16, 22, 24);
    ctx.strokeStyle = 'rgba(220,235,200,.45)'; ctx.lineWidth = 1.4; ctx.strokeRect(-6, -16, 22, 24);
    ctx.fillStyle = '#ffd23d'; ctx.fillRect(-32, -6, 14, 6); ctx.fillRect(-40, -6, 4, 6);
    ctx.fillStyle = '#f2fff6'; ctx.fillRect(2, -8, 10, 4); ctx.fillRect(5, -11, 4, 10);
    ctx.fillStyle = '#e8f5d8'; ctx.font = '900 11px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('RESCUE', -18, -15);
    /* 메인 로터 mast + 회전 블레이드 */
    ctx.fillStyle = '#222a16'; ctx.fillRect(-10, -44, 10, 16);
    var rot = t * 26;
    ctx.save(); ctx.translate(-5, -46);
    var blur = ctx.createRadialGradient(0, 0, 20, 0, 0, 116);
    blur.addColorStop(0, 'rgba(210,225,235,.18)'); blur.addColorStop(1, 'rgba(210,225,235,0)');
    ctx.fillStyle = blur; ctx.beginPath(); ctx.ellipse(0, 0, 116, 15, 0, 0, TAU); ctx.fill();
    for (var bl = 0; bl < 4; bl++) {
      var ba = rot + bl * Math.PI / 2;
      var blx = Math.cos(ba) * 112, bly = Math.sin(ba) * 12;
      ctx.strokeStyle = bl % 2 ? '#39404c' : '#59636f'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(blx, bly); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(blx, bly); ctx.stroke();
    }
    ctx.fillStyle = '#161b22'; ctx.beginPath(); ctx.arc(0, 0, 7, 0, TAU); ctx.fill();
    ctx.restore();
    /* 서치라이트 빛줄기 (좌우로 쓸고 내려옴) */
    var sw = 0.5 + 0.5 * Math.sin(t * 1.6);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.translate(42, 10); ctx.rotate(0.95 + sw * 0.45);
    var slg = ctx.createLinearGradient(0, 0, 0, 190);
    slg.addColorStop(0, 'rgba(255,245,180,.62)'); slg.addColorStop(1, 'rgba(255,245,180,0)');
    ctx.fillStyle = slg; ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(4, 0); ctx.lineTo(58, 180); ctx.lineTo(-46, 180); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#fff6c2'; ctx.beginPath(); ctx.arc(42, 10, 5, 0, TAU); ctx.fill();
    /* 항공 등화 (빨강/초록 점멸) */
    var lgn = Math.sin(t * 6) > 0;
    ctx.fillStyle = lgn ? '#ff4d5d' : '#5a1a22'; ctx.beginPath(); ctx.arc(-36, 0, 4.2, 0, TAU); ctx.fill();
    ctx.fillStyle = lgn ? '#4dff9a' : '#175c38'; ctx.beginPath(); ctx.arc(48, 6, 4.2, 0, TAU); ctx.fill();
    ctx.restore();
    /* 탈출 깃발 (게이트 오른쪽) */
    var flagX = tx + 150, flagY = groundAt(flagX);
    ctx.strokeStyle = '#7d8aa3'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(flagX, flagY); ctx.lineTo(flagX, flagY - 156); ctx.stroke();
    var wv = Math.sin(t * 5) * 6, wv2 = Math.sin(t * 5 + 1) * 5;
    ctx.fillStyle = '#1fae6a'; ctx.beginPath(); ctx.moveTo(flagX, flagY - 156); ctx.quadraticCurveTo(flagX + 28, flagY - 148 + wv2, flagX + 58, flagY - 152 + wv); ctx.lineTo(flagX + 58, flagY - 116 + wv); ctx.quadraticCurveTo(flagX + 28, flagY - 112 + wv2, flagX, flagY - 120); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#c8ffe0'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#f2fff6'; ctx.font = '900 14px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('🚁 탈출', flagX + 30, flagY - 135 + wv * 0.4);
    /* 기지 전체 초록빛 */
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    var fgl = ctx.createRadialGradient(tx, ty - 90, 30, tx, ty - 90, 360);
    fgl.addColorStop(0, 'rgba(150,255,200,.14)'); fgl.addColorStop(1, 'rgba(150,255,200,0)');
    ctx.fillStyle = fgl; ctx.beginPath(); ctx.arc(tx, ty - 90, 360, 0, TAU); ctx.fill();
    ctx.restore();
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
    ctx.fillText('STAGE ' + ST.idx + ' · ' + fmtNum(ST.goalM) + 'm' + (ST.meta && ST.meta.name ? ' · ' + ST.meta.name : ''), tx, ty - 92);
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
        ctx.shadowColor = 'rgba(255,70,70,.9)'; ctx.shadowBlur = 14;
        ctx.strokeStyle = 'rgba(255,110,100,' + (0.45 + pulse * 0.4).toFixed(2) + ')'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.arc(0, 0, 22 + pulse * 4, 0, TAU); ctx.stroke();
        ctx.shadowBlur = 0;
        var jg = ctx.createLinearGradient(-12, -15, 12, 15); jg.addColorStop(0, '#ff6b63'); jg.addColorStop(0.45, '#e0323c'); jg.addColorStop(1, '#8f1c24');
        ctx.fillStyle = jg; rr(ctx, -12, -15, 24, 30, 4); ctx.fill(); ctx.strokeStyle = '#4a0a10'; ctx.lineWidth = 2.2; ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(-8, -12, 3, 22);
        ctx.fillStyle = '#7a1018'; ctx.fillRect(-4, -19, 8, 5);
        ctx.strokeStyle = '#7a1018'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-8, -15); ctx.lineTo(-8, -22); ctx.lineTo(1, -22); ctx.stroke();
        ctx.fillStyle = '#ffe27a'; ctx.font = '900 15px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('⛽', 0, 1);
        ctx.font = '900 9px ' + FONT; ctx.fillStyle = '#fff3c4'; ctx.strokeStyle = '#3a1a04'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
        ctx.strokeText('연료', 0, -32); ctx.fillText('연료', 0, -32);
        ctx.restore();
      }
    }
  }

  /* ── 좀비 그리기 ────────────────────────────────────────────────── */
  function drawZombie(ctx, z, t) {
    var ty = ZTYPES[z.type];
    var h = ty.h;
    /* zr17: 부착 좌표가 아직 없거나 비유한 값이면 원래 좌표로 안전하게 대체 */
    var zcx = z.cling ? z.clingX : z.x, zcy = z.cling ? z.clingY : z.y;
    var x = isFinite(zcx) ? zcx : z.x;
    var y = (isFinite(zcx) && isFinite(zcy)) ? zcy + 14 : z.y;
    if (!isFinite(x)) x = z.x;
    if (!isFinite(y)) y = z.y;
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
    /* zr12: 실루엣 아웃라인 (뒤에 어두운 테두리를 살짝 크게) */
    ctx.fillStyle = 'rgba(8,6,16,.55)';
    rr(ctx, -tw / 2 + h * 0.02 - 2.4, -h * 0.82 - 2.4, tw + 4.8, h * 0.42 + 4.8, h * 0.1); ctx.fill();
    ctx.fillStyle = cloth;
    rr(ctx, -tw / 2 + h * 0.02, -h * 0.82, tw, h * 0.42, h * 0.08); ctx.fill();
    ctx.strokeStyle = 'rgba(8,6,16,.72)'; ctx.lineWidth = 2.0; ctx.stroke();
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
    // arms (zr12: 뒤에 어두운 아웃라인 스트로크를 먼저 깔아 실루엣을 또렷하게)
    var armY = -h * 0.74, reach = h * (z.type === 'runner' ? 0.5 : 0.44);
    ctx.strokeStyle = 'rgba(8,6,16,.62)';
    ctx.lineWidth = h * (z.type === 'brute' || z.type === 'alpha' ? 0.14 : 0.09) + 3;
    ctx.beginPath(); ctx.moveTo(tw * 0.3, armY); ctx.quadraticCurveTo(tw * 0.5, armY + h * 0.04 + swing * h * 0.03, reach, armY + h * 0.1 - swing * h * 0.06); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(tw * 0.2, armY + h * 0.05); ctx.quadraticCurveTo(tw * 0.42, armY + h * 0.1, reach * 0.86, armY + h * 0.18 + swing * h * 0.05); ctx.stroke();
    ctx.strokeStyle = (z.type === 'brute' || z.type === 'alpha') ? skin : clothD;
    ctx.lineWidth = h * (z.type === 'brute' || z.type === 'alpha' ? 0.14 : 0.09);
    ctx.beginPath(); ctx.moveTo(tw * 0.3, armY); ctx.quadraticCurveTo(tw * 0.5, armY + h * 0.04 + swing * h * 0.03, reach, armY + h * 0.1 - swing * h * 0.06); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(tw * 0.2, armY + h * 0.05); ctx.quadraticCurveTo(tw * 0.42, armY + h * 0.1, reach * 0.86, armY + h * 0.18 + swing * h * 0.05); ctx.stroke();
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(reach, armY + h * 0.1 - swing * h * 0.06, h * 0.055, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(reach * 0.86, armY + h * 0.18 + swing * h * 0.05, h * 0.05, 0, TAU); ctx.fill();
    // head
    var hx = h * 0.07, hy = -h * 0.92;
    ctx.fillStyle = 'rgba(8,6,16,.62)'; ctx.beginPath(); ctx.arc(hx, hy, h * 0.145 + 2.2, 0, TAU); ctx.fill();
    ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(hx, hy, h * 0.145, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(8,6,16,.75)'; ctx.lineWidth = 2.0; ctx.stroke();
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
      /* zr12: 피격 순간 몸통·머리 전체 화이트 플래시 (가산 합성) */
      var fa = Math.min(0.82, z.hitFlash * 6.5);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(255,246,230,' + fa.toFixed(2) + ')';
      rr(ctx, -tw / 2 + h * 0.02, -h * 0.82, tw, h * 0.42, h * 0.08); ctx.fill();
      ctx.beginPath(); ctx.arc(hx, hy, h * 0.145, 0, TAU); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    if ((z.type === 'brute' || z.type === 'alpha') && z.hp < z.maxHp) {
      /* zr12: 깔끔한 라운드 체력바 (그라데이션 + 눈금 + 알파 아이콘) */
      var bw = z.type === 'alpha' ? 78 : 44, bx = x - bw / 2, byy = y - h - 18, bh = z.type === 'alpha' ? 8 : 6;
      /* zr17: 비유한 좌표면 체력바 그라데이션을 그리지 않는다 (createLinearGradient TypeError 방지) */
      if (!isFinite(bx) || !isFinite(byy)) return;
      ctx.save();
      ctx.fillStyle = 'rgba(6,8,20,.82)'; rr(ctx, bx - 2, byy - 2, bw + 4, bh + 4, (bh + 4) / 2); ctx.fill();
      ctx.strokeStyle = z.type === 'alpha' ? 'rgba(255,120,140,.75)' : 'rgba(255,200,120,.6)'; ctx.lineWidth = 1.4; ctx.stroke();
      var hf = clamp(z.hp / z.maxHp, 0, 1);
      var hg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      if (z.type === 'alpha') { hg.addColorStop(0, '#ff2b3d'); hg.addColorStop(0.6, '#ff6a4d'); hg.addColorStop(1, '#ffb36a'); }
      else { hg.addColorStop(0, '#ff9f1c'); hg.addColorStop(1, '#ffe27a'); }
      ctx.fillStyle = hg; rr(ctx, bx, byy, Math.max(2, bw * hf), bh, bh / 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.35)'; rr(ctx, bx + 1, byy + 1, Math.max(0, bw * hf - 2), bh * 0.35, bh * 0.2); ctx.fill();
      ctx.fillStyle = 'rgba(8,10,22,.55)';
      for (var tk = 1; tk < 4; tk++) ctx.fillRect(bx + bw * tk / 4 - 0.5, byy, 1, bh);
      if (z.type === 'alpha') { ctx.fillStyle = '#ffe0e6'; ctx.font = '900 9px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('☣', x, byy - 9); }
      ctx.restore();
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
    } else if (paintId === 'gold') {
      g.addColorStop(0, '#fffbe0'); g.addColorStop(0.25, '#ffe27a'); g.addColorStop(0.55, '#e8b62a'); g.addColorStop(0.8, '#fff0a0'); g.addColorStop(1, '#9a6a08');
    } else if (paintId === 'white') {
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.4, '#f1f5fb'); g.addColorStop(0.75, '#d6e0ec'); g.addColorStop(1, '#9fb0c8');
    } else if (paintId === 'green') {
      g.addColorStop(0, '#d6ffb0'); g.addColorStop(0.35, '#39ef7a'); g.addColorStop(1, '#0a7a3a');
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

  function drawWheel(ctx, x, y, R, ang, rimColor, style, wlv) {
    wlv = wlv || 0;
    if (style === 'bike') {
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang || 0);
      ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.lineWidth = Math.max(3, R * 0.2); ctx.strokeStyle = '#14151f'; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, R * 0.86, 0, TAU); ctx.lineWidth = Math.max(1.2, R * 0.06); ctx.strokeStyle = '#8f99ad'; ctx.stroke();
      ctx.lineWidth = Math.max(1, R * 0.05); ctx.strokeStyle = '#c9d2e0';
      for (var bi = 0; bi < 12; bi++) { var ba = bi * TAU / 12; ctx.beginPath(); ctx.moveTo(Math.cos(ba) * R * 0.16, Math.sin(ba) * R * 0.16); ctx.lineTo(Math.cos(ba) * R * 0.84, Math.sin(ba) * R * 0.84); ctx.stroke(); }
      ctx.beginPath(); ctx.arc(0, 0, R * 0.18, 0, TAU); ctx.fillStyle = '#9aa6bd'; ctx.fill(); ctx.strokeStyle = '#2a3145'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.restore(); return;
    }
    ctx.save();
    /* Lv.4 몬스터 휠 · Lv.5 무한궤도: 타이어가 커지되 지면에 닿는 바닥은 유지하도록 중심을 살짝 올린다 */
    var grow = wlv >= 5 ? 0.14 : (wlv >= 4 ? 0.10 : 0);
    if (grow > 0) { ctx.translate(x, y - R * grow * 0.85); x = 0; y = 0; R = R * (1 + grow); }
    ctx.translate(x, y);
    if (wlv >= 5) {
      /* 무한궤도 트랙 링 */
      ctx.beginPath(); ctx.arc(0, 0, R * 0.98, 0, TAU); ctx.fillStyle = '#1b1f2c'; ctx.fill();
      ctx.strokeStyle = '#4a5468'; ctx.lineWidth = Math.max(4, R * 0.22); ctx.beginPath(); ctx.arc(0, 0, R * 0.9, 0, TAU); ctx.stroke();
      ctx.strokeStyle = '#05060c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, R * 1.0, 0, TAU); ctx.stroke();
      ctx.save(); ctx.rotate(ang);
      ctx.strokeStyle = '#7b8699'; ctx.lineWidth = Math.max(1.6, R * 0.075);
      for (var lk = 0; lk < 16; lk++) { var la2 = lk * TAU / 16; ctx.beginPath(); ctx.moveTo(Math.cos(la2) * R * 0.8, Math.sin(la2) * R * 0.8); ctx.lineTo(Math.cos(la2) * R * 0.99, Math.sin(la2) * R * 0.99); ctx.stroke(); }
      ctx.restore();
    } else if (wlv >= 3) {
      /* 스파이크 트레드 (Lv.3 가시 · Lv.4 몬스터 스파이크) */
      var nSp = wlv >= 4 ? 14 : 10;
      ctx.save(); ctx.rotate(ang);
      ctx.fillStyle = '#e2eaf7'; ctx.strokeStyle = '#0c101c'; ctx.lineWidth = 1.2;
      for (var sp = 0; sp < nSp; sp++) {
        var sa2 = sp * TAU / nSp, sr0 = R * 0.97, sr1 = R * (wlv >= 4 ? 1.22 : 1.15);
        ctx.beginPath();
        ctx.moveTo(Math.cos(sa2 - 0.1) * sr0, Math.sin(sa2 - 0.1) * sr0);
        ctx.lineTo(Math.cos(sa2) * sr1, Math.sin(sa2) * sr1);
        ctx.lineTo(Math.cos(sa2 + 0.1) * sr0, Math.sin(sa2 + 0.1) * sr0);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    }
    ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fillStyle = '#14151f'; ctx.fill();
    ctx.lineWidth = 2 + (wlv >= 4 ? 1.2 : 0); ctx.strokeStyle = '#05060c'; ctx.stroke();
    ctx.save(); ctx.rotate(ang);
    ctx.strokeStyle = '#2c2e3c'; ctx.lineWidth = Math.max(2, R * (wlv >= 2 ? 0.17 : 0.14));
    var nTr = wlv >= 2 ? 12 : 8;
    for (var i = 0; i < nTr; i++) {
      var a = i * TAU / nTr;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * 0.83, Math.sin(a) * R * 0.83); ctx.lineTo(Math.cos(a) * R * 0.99, Math.sin(a) * R * 0.99); ctx.stroke();
    }
    /* 굵은 오프로드 트레드 홈 */
    ctx.strokeStyle = 'rgba(70,76,94,.9)'; ctx.lineWidth = Math.max(1.4, R * 0.09);
    for (var ti2 = 0; ti2 < 12; ti2++) {
      var ta = ti2 * TAU / 12 + TAU / 24;
      ctx.beginPath(); ctx.arc(0, 0, R * 0.9, ta, ta + 0.16); ctx.stroke();
    }
    /* 타이어 옆면 하이라이트 */
    ctx.strokeStyle = 'rgba(160,170,195,.35)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(0, 0, R * 0.7, Math.PI * 1.05, Math.PI * 1.6); ctx.stroke();
    var rg = ctx.createRadialGradient(-R * 0.2, -R * 0.2, R * 0.1, 0, 0, R * 0.62);
    rg.addColorStop(0, '#eef3ff'); rg.addColorStop(0.6, rimColor || '#9aa6bd'); rg.addColorStop(1, '#4a5468');
    ctx.beginPath(); ctx.arc(0, 0, R * 0.6, 0, TAU); ctx.fillStyle = rg; ctx.fill();
    ctx.strokeStyle = '#0b0d16'; ctx.lineWidth = 1.6; ctx.stroke();
    /* zr12: 림 스펙큘러 하이라이트 + 브레이크 캘리퍼 포인트 */
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = Math.max(1, R * 0.06); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 0, R * 0.46, Math.PI * 1.12, Math.PI * 1.42); ctx.stroke();
    ctx.fillStyle = 'rgba(255,110,80,.85)';
    ctx.beginPath(); ctx.arc(-R * 0.5, 0, Math.max(1, R * 0.07), 0, TAU); ctx.fill();
    if (wlv >= 4) {
      /* 골드/스틸 빅 림 링 */
      ctx.strokeStyle = wlv >= 5 ? '#ffd23d' : '#c9d2e0'; ctx.lineWidth = Math.max(2, R * 0.1);
      ctx.beginPath(); ctx.arc(0, 0, R * 0.52, 0, TAU); ctx.stroke();
    }
    ctx.strokeStyle = '#2a3145'; ctx.lineWidth = Math.max(2, R * 0.13);
    for (var s = 0; s < 5; s++) {
      var sa = s * TAU / 5;
      ctx.beginPath(); ctx.moveTo(Math.cos(sa) * R * 0.12, Math.sin(sa) * R * 0.12); ctx.lineTo(Math.cos(sa) * R * 0.52, Math.sin(sa) * R * 0.52); ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(0, 0, R * 0.16, 0, TAU); ctx.fillStyle = '#1c2133'; ctx.fill();
    /* 림 볼트 5개 */
    ctx.fillStyle = '#e8eefc';
    for (var lv = 0; lv < 5; lv++) {
      var la = lv * TAU / 5 + 0.3;
      ctx.beginPath(); ctx.arc(Math.cos(la) * R * 0.36, Math.sin(la) * R * 0.36, Math.max(0.8, R * 0.045), 0, TAU); ctx.fill();
    }
    ctx.restore();
    ctx.restore();
  }

  function archAt(ctx, cx, cy, R) {
    ctx.beginPath(); ctx.arc(cx, cy, R + 4, Math.PI * 1.02, Math.PI * 1.98);
    ctx.lineWidth = 5; ctx.strokeStyle = '#0a0c16'; ctx.lineCap = 'round'; ctx.stroke();
  }

  /* ══ 차량 문양(데칼) 벡터 드로잉 — 차체 옆면/장갑 플레이트 위에 선명하게 ══ */
  function paintIsLight(paintId) {
    var pt = PAINTS[paintId] || PAINTS.red;
    var m = /^#([0-9a-fA-F]{2})([0-9a-fA-F]{2})([0-9a-fA-F]{2})$/.exec(pt.main || '');
    if (!m) return false;
    var r = parseInt(m[1], 16), g = parseInt(m[2], 16), b = parseInt(m[3], 16);
    return (0.299 * r + 0.587 * g + 0.114 * b) > 150;
  }
  function decalPal(paintId) {
    var light = paintIsLight(paintId);
    return {
      light: light,
      inkA: light ? 'rgba(14,18,30,.94)' : 'rgba(255,255,255,.95)',
      accent: light ? '#c41f2c' : '#ffd23d',
      outline: 'rgba(8,10,18,.92)'
    };
  }
  function drawStarShape(ctx, cx, cy, ro, ri, n, rot) {
    n = n || 5;
    ctx.beginPath();
    for (var i = 0; i < n * 2; i++) {
      var a = (rot || 0) - Math.PI / 2 + i * Math.PI / n;
      var r = (i % 2) ? ri : ro;
      var px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }
  function drawEmblemDisc(ctx, cx, cy, R, ring) {
    ctx.save();
    var g = ctx.createRadialGradient(cx - R * 0.25, cy - R * 0.3, R * 0.1, cx, cy, R);
    g.addColorStop(0, '#2a3650'); g.addColorStop(0.65, '#131a2b'); g.addColorStop(1, '#070a12');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();
    ctx.lineWidth = Math.max(1.8, R * 0.14); ctx.strokeStyle = ring || '#ffd23d'; ctx.stroke();
    ctx.lineWidth = Math.max(0.8, R * 0.05); ctx.strokeStyle = 'rgba(255,255,255,.35)';
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.86, 0, TAU); ctx.stroke();
    ctx.restore();
  }
  function drawBoltShape(ctx, bx, by, w, h) {
    ctx.beginPath();
    ctx.moveTo(bx + w * 0.52, by); ctx.lineTo(bx + w, by); ctx.lineTo(bx + w * 0.60, by + h * 0.44); ctx.lineTo(bx + w * 1.02, by + h * 0.44);
    ctx.lineTo(bx + w * 0.10, by + h); ctx.lineTo(bx + w * 0.36, by + h * 0.56); ctx.lineTo(bx - w * 0.06, by + h * 0.56);
    ctx.closePath();
  }
  function qpt(p0, p1, p2, u) {
    var v = 1 - u;
    return { x: v * v * p0.x + 2 * u * v * p1.x + u * u * p2.x, y: v * v * p0.y + 2 * u * v * p1.y + u * u * p2.y };
  }
  var ART_MOTOS = { bike: 1, scooter: 1, moto: 1 };
  /* 문양(데칼) 안전 구역: 차량 옆면 도어/차체 영역 안에만 딱 들어가게 — 창문(유리)·바퀴·외곽선 침범 금지 */
  var DECAL_ZONE = {
    compact:   { x0: -22, x1: 22, y0: -11, y1: 13 },
    sedan:     { x0: -27, x1: 27, y0: -9, y1: 15 },
    suv:       { x0: -29, x1: 29, y0: -9, y1: 16 },
    buggy:     { x0: -21, x1: 21, y0: -9, y1: 14 },
    muscle:    { x0: -34, x1: 34, y0: -7, y1: 15 },
    super:     { x0: -36, x1: 36, y0: -7, y1: 14 },
    pickup:    { x0: -16, x1: 30, y0: -9, y1: 16 },
    humvee:    { x0: -28, x1: 28, y0: -16, y1: 17 },
    truck:     { x0: -42, x1: 42, y0: -8, y1: 18 },
    jeep:      { x0: -27, x1: 27, y0: -8, y1: 15 },
    schoolbus: { x0: -46, x1: 46, y0: -15, y1: 18 },
    bigtruck:  { x0: -52, x1: 52, y0: -12, y1: 20 },
    firetruck: { x0: -43, x1: 43, y0: -14, y1: 19 },
    miltruck:  { x0: -42, x1: 42, y0: -12, y1: 19 },
    apc:       { x0: -40, x1: 40, y0: -19, y1: 4 },
    mlrs:      { x0: -34, x1: 34, y0: -14, y1: 4 },
    tank:      { x0: -46, x1: 46, y0: -18, y1: 4 },
    supertank: { x0: -50, x1: 50, y0: -18, y1: 4 }
  };
  function drawDecal(ctx, v, dc, paintId) {
    if (!dc || dc === 'none' || !DECALS[dc]) return;
    var s = v.shape;
    if (ART_MOTOS[s]) return;
    var dz = DECAL_ZONE[s];
    if (!dz) return;
    var x0 = dz.x0, y0 = dz.y0, ww = dz.x1 - dz.x0, hh = dz.y1 - dz.y0;
    if (ww < 12 || hh < 9) return;
    var y1 = y0 + hh;
    var pal = decalPal(paintId);
    var cx = x0 + ww * 0.5, cy = y0 + hh * 0.5;
    ctx.save();
    rr(ctx, x0, y0, ww, hh, Math.min(6, hh * 0.3));
    ctx.clip();
    if (dc === 'stripe') {
      var bw = Math.max(2.6, hh * 0.155), gap = Math.max(1.4, hh * 0.055);
      var sy = cy - bw - gap * 0.5;
      ctx.fillStyle = pal.inkA;
      ctx.fillRect(x0 - 2, sy, ww + 4, bw); ctx.fillRect(x0 - 2, sy + bw + gap, ww + 4, bw);
      ctx.fillStyle = pal.accent;
      ctx.fillRect(x0 - 2, sy + bw + gap * 0.5 - Math.max(0.6, gap * 0.25), ww + 4, Math.max(1.2, gap * 0.5));
      ctx.strokeStyle = 'rgba(8,10,18,.6)'; ctx.lineWidth = 1.1;
      ctx.strokeRect(x0 - 2, sy, ww + 4, bw); ctx.strokeRect(x0 - 2, sy + bw + gap, ww + 4, bw);
    } else if (dc === 'lightning') {
      var bh3 = hh * 0.66, bw3 = bh3 * 0.46;
      ctx.save(); ctx.translate(x0 + ww * 0.20, cy - bh3 * 0.30);
      drawBoltShape(ctx, 0, 0, bw3, bh3);
      ctx.fillStyle = '#ffd23d'; ctx.fill(); ctx.strokeStyle = pal.outline; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke();
      ctx.restore();
      var bh = hh * 0.96, bw2 = bh * 0.46;
      ctx.save(); ctx.translate(x0 + ww * 0.52, cy - bh * 0.48);
      drawBoltShape(ctx, 0, 0, bw2, bh);
      ctx.fillStyle = '#ffe94f'; ctx.fill(); ctx.strokeStyle = pal.outline; ctx.lineWidth = 2.4; ctx.lineJoin = 'round'; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.moveTo(bw2 * 0.56, bh * 0.04); ctx.lineTo(bw2 * 0.86, bh * 0.04); ctx.lineTo(bw2 * 0.52, bh * 0.42); ctx.lineTo(bw2 * 0.68, bh * 0.10); ctx.closePath(); ctx.fill();
      ctx.restore();
    } else if (dc === 'flame') {
      var fy = y1 + 1;
      var tongue = function (sx, tlen, trise, tthick, col, ol) {
        ctx.beginPath();
        ctx.moveTo(sx, fy);
        ctx.quadraticCurveTo(sx + tlen * 0.30, fy - tthick, sx + tlen * 0.60, fy - trise * 0.42);
        ctx.quadraticCurveTo(sx + tlen * 0.80, fy - trise * 0.80, sx + tlen, fy - trise);
        ctx.quadraticCurveTo(sx + tlen * 0.74, fy - trise * 0.30, sx + tlen * 0.56, fy);
        ctx.closePath();
        ctx.fillStyle = col; ctx.fill();
        if (ol) { ctx.strokeStyle = pal.outline; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.stroke(); }
      };
      tongue(x0 + ww * 0.02, ww * 0.62, hh * 0.94, hh * 0.5, '#d8261c', true);
      tongue(x0 + ww * 0.20, ww * 0.66, hh * 0.82, hh * 0.42, '#d8261c', true);
      tongue(x0 + ww * 0.07, ww * 0.48, hh * 0.76, hh * 0.38, '#ff7a1a', false);
      tongue(x0 + ww * 0.25, ww * 0.50, hh * 0.64, hh * 0.30, '#ff7a1a', false);
      tongue(x0 + ww * 0.12, ww * 0.32, hh * 0.56, hh * 0.24, '#ffe04d', false);
      tongue(x0 + ww * 0.30, ww * 0.32, hh * 0.44, hh * 0.20, '#ffe04d', false);
    } else if (dc === 'star') {
      var Rs = Math.min(hh * 0.42, ww * 0.42, 21);
      drawEmblemDisc(ctx, cx, cy, Rs, '#ffd23d');
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, Rs * 0.84, 0, TAU); ctx.clip();
      drawStarShape(ctx, cx, cy, Rs * 0.78, Rs * 0.32);
      ctx.fillStyle = '#f4f8ff'; ctx.fill(); ctx.strokeStyle = pal.outline; ctx.lineWidth = Math.max(1.2, Rs * 0.08); ctx.lineJoin = 'round'; ctx.stroke();
      ctx.fillStyle = '#ffd23d';
      [-1, 1].forEach(function (sd) {
        var bx = cx + sd * Rs * 0.56;
        ctx.beginPath(); ctx.moveTo(bx, cy - Rs * 0.28); ctx.lineTo(bx + sd * Rs * 0.26, cy); ctx.lineTo(bx, cy + Rs * 0.28); ctx.lineTo(bx - sd * Rs * 0.10, cy + Rs * 0.28); ctx.lineTo(bx + sd * Rs * 0.13, cy); ctx.lineTo(bx - sd * Rs * 0.10, cy - Rs * 0.28); ctx.closePath(); ctx.fill();
      });
      ctx.restore();
    } else if (dc === 'shark') {
      var mx0 = x0 + ww * 0.34, mx1 = x0 + ww * 1.0, my = cy + hh * 0.04;
      ctx.fillStyle = '#f4f8ff'; ctx.strokeStyle = pal.outline; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(x0 + ww * 0.84, cy - hh * 0.32, hh * 0.11, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#0b0e18'; ctx.beginPath(); ctx.arc(x0 + ww * 0.86, cy - hh * 0.32, hh * 0.055, 0, TAU); ctx.fill();
      ctx.strokeStyle = pal.outline; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(x0 + ww * 0.76, cy - hh * 0.46); ctx.lineTo(x0 + ww * 0.94, cy - hh * 0.36); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(mx0, my);
      ctx.quadraticCurveTo((mx0 + mx1) / 2, my - hh * 0.56, mx1, my - hh * 0.06);
      ctx.quadraticCurveTo((mx0 + mx1) / 2, my + hh * 0.50, mx0, my);
      ctx.closePath();
      ctx.fillStyle = '#b81f2c'; ctx.fill(); ctx.strokeStyle = pal.outline; ctx.lineWidth = 2.2; ctx.stroke();
      var uP0 = { x: mx0, y: my }, uP1 = { x: (mx0 + mx1) / 2, y: my - hh * 0.56 }, uP2 = { x: mx1, y: my - hh * 0.06 };
      var lP0 = { x: mx1, y: my - hh * 0.06 }, lP1 = { x: (mx0 + mx1) / 2, y: my + hh * 0.50 }, lP2 = { x: mx0, y: my };
      ctx.fillStyle = '#f6f9ff'; ctx.strokeStyle = pal.outline; ctx.lineWidth = 1.3; ctx.lineJoin = 'round';
      for (var ti = 0; ti < 5; ti++) {
        var ua = qpt(uP0, uP1, uP2, (ti + 0.18) / 5.2), ub = qpt(uP0, uP1, uP2, (ti + 0.82) / 5.2);
        ctx.beginPath(); ctx.moveTo(ua.x, ua.y); ctx.lineTo(ub.x, ub.y); ctx.lineTo((ua.x + ub.x) / 2 + 2, (ua.y + ub.y) / 2 + hh * 0.20); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      for (var tj = 0; tj < 4; tj++) {
        var la = qpt(lP0, lP1, lP2, (tj + 0.20) / 4.3), lb = qpt(lP0, lP1, lP2, (tj + 0.80) / 4.3);
        ctx.beginPath(); ctx.moveTo(la.x, la.y); ctx.lineTo(lb.x, lb.y); ctx.lineTo((la.x + lb.x) / 2 - 2, (la.y + lb.y) / 2 - hh * 0.19); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    } else if (dc === 'skull') {
      var Rk = Math.min(hh * 0.42, ww * 0.42, 21);
      drawEmblemDisc(ctx, cx, cy, Rk, '#e6edf8');
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, Rk * 0.84, 0, TAU); ctx.clip();
      ctx.strokeStyle = '#eef3ff'; ctx.lineWidth = Math.max(2.2, Rk * 0.17); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx - Rk * 0.60, cy - Rk * 0.48); ctx.lineTo(cx + Rk * 0.60, cy + Rk * 0.56); ctx.moveTo(cx + Rk * 0.60, cy - Rk * 0.48); ctx.lineTo(cx - Rk * 0.60, cy + Rk * 0.56); ctx.stroke();
      ctx.fillStyle = '#f2f6ff'; ctx.strokeStyle = pal.outline; ctx.lineWidth = Math.max(1.2, Rk * 0.07);
      ctx.beginPath(); ctx.arc(cx, cy - Rk * 0.12, Rk * 0.52, 0, TAU); ctx.fill(); ctx.stroke();
      rr(ctx, cx - Rk * 0.32, cy + Rk * 0.20, Rk * 0.64, Rk * 0.40, Rk * 0.10); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#0b0e18';
      ctx.beginPath(); ctx.arc(cx - Rk * 0.21, cy - Rk * 0.12, Rk * 0.14, 0, TAU); ctx.arc(cx + Rk * 0.21, cy - Rk * 0.12, Rk * 0.14, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(cx, cy + Rk * 0.05); ctx.lineTo(cx - Rk * 0.08, cy + Rk * 0.20); ctx.lineTo(cx + Rk * 0.08, cy + Rk * 0.20); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#0b0e18'; ctx.lineWidth = Math.max(0.9, Rk * 0.05);
      for (var tk = -1; tk <= 1; tk++) { ctx.beginPath(); ctx.moveTo(cx + tk * Rk * 0.14, cy + Rk * 0.34); ctx.lineTo(cx + tk * Rk * 0.14, cy + Rk * 0.58); ctx.stroke(); }
      ctx.restore();
    } else if (dc === 'eagle') {
      var Re = Math.min(hh * 0.42, ww * 0.42, 22);
      drawEmblemDisc(ctx, cx, cy, Re, '#ffd23d');
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, Re * 0.84, 0, TAU); ctx.clip();
      ctx.lineJoin = 'round';
      [-1, 1].forEach(function (sd) {
        ctx.fillStyle = '#f6f9ff'; ctx.strokeStyle = pal.outline; ctx.lineWidth = Math.max(1.1, Re * 0.065);
        ctx.beginPath();
        ctx.moveTo(cx + sd * Re * 0.08, cy + Re * 0.02);
        ctx.lineTo(cx + sd * Re * 0.36, cy - Re * 0.56); ctx.lineTo(cx + sd * Re * 0.50, cy - Re * 0.68); ctx.lineTo(cx + sd * Re * 0.52, cy - Re * 0.30);
        ctx.lineTo(cx + sd * Re * 0.72, cy - Re * 0.46); ctx.lineTo(cx + sd * Re * 0.62, cy - Re * 0.10);
        ctx.lineTo(cx + sd * Re * 0.88, cy - Re * 0.16); ctx.lineTo(cx + sd * Re * 0.66, cy + Re * 0.10);
        ctx.lineTo(cx + sd * Re * 0.82, cy + Re * 0.28); ctx.lineTo(cx + sd * Re * 0.40, cy + Re * 0.26); ctx.lineTo(cx + sd * Re * 0.16, cy + Re * 0.34);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = 'rgba(20,26,44,.45)'; ctx.lineWidth = Math.max(0.7, Re * 0.04);
        ctx.beginPath(); ctx.moveTo(cx + sd * Re * 0.22, cy - Re * 0.10); ctx.lineTo(cx + sd * Re * 0.50, cy - Re * 0.42); ctx.moveTo(cx + sd * Re * 0.24, cy + Re * 0.04); ctx.lineTo(cx + sd * Re * 0.64, cy - Re * 0.20); ctx.stroke();
      });
      ctx.fillStyle = '#f6f9ff'; ctx.strokeStyle = pal.outline; ctx.lineWidth = Math.max(1.1, Re * 0.065);
      ctx.beginPath(); ctx.ellipse(cx, cy + Re * 0.12, Re * 0.20, Re * 0.34, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffd23d'; ctx.beginPath(); ctx.moveTo(cx - Re * 0.16, cy + Re * 0.40); ctx.lineTo(cx, cy + Re * 0.72); ctx.lineTo(cx + Re * 0.16, cy + Re * 0.40); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f6f9ff'; ctx.beginPath(); ctx.arc(cx + Re * 0.06, cy - Re * 0.34, Re * 0.20, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffd23d'; ctx.beginPath(); ctx.moveTo(cx + Re * 0.22, cy - Re * 0.40); ctx.lineTo(cx + Re * 0.46, cy - Re * 0.28); ctx.lineTo(cx + Re * 0.22, cy - Re * 0.22); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#0b0e18'; ctx.beginPath(); ctx.arc(cx + Re * 0.10, cy - Re * 0.38, Re * 0.045, 0, TAU); ctx.fill();
      ctx.restore();
    } else if (dc === 'lion') {
      var Rl = Math.min(hh * 0.40, ww * 0.40, 20);
      for (var mi = 0; mi < 12; mi++) {
        var ma = mi * TAU / 12 - Math.PI / 2, ma2 = ma + TAU / 24, ma3 = ma - TAU / 24;
        var ro = Rl * (mi % 2 ? 1.02 : 1.14), ri = Rl * 0.62;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ma3) * ri, cy + Math.sin(ma3) * ri);
        ctx.lineTo(cx + Math.cos(ma) * ro, cy + Math.sin(ma) * ro);
        ctx.lineTo(cx + Math.cos(ma2) * ri, cy + Math.sin(ma2) * ri);
        ctx.closePath();
        var mg = ctx.createLinearGradient(cx, cy - Rl, cx, cy + Rl);
        mg.addColorStop(0, '#ffe27a'); mg.addColorStop(0.55, '#e8a020'); mg.addColorStop(1, '#8a4a08');
        ctx.fillStyle = mg; ctx.fill(); ctx.strokeStyle = pal.outline; ctx.lineWidth = Math.max(1.2, Rl * 0.07); ctx.lineJoin = 'round'; ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(cx, cy + Rl * 0.08, Rl * 0.60, 0, TAU);
      var fg = ctx.createRadialGradient(cx - Rl * 0.15, cy - Rl * 0.12, Rl * 0.1, cx, cy + Rl * 0.08, Rl * 0.62);
      fg.addColorStop(0, '#ffe9b0'); fg.addColorStop(0.6, '#f6c24a'); fg.addColorStop(1, '#c98414');
      ctx.fillStyle = fg; ctx.fill(); ctx.strokeStyle = pal.outline; ctx.lineWidth = Math.max(1.4, Rl * 0.08); ctx.stroke();
      ctx.fillStyle = '#2a1606';
      [-1, 1].forEach(function (sd) {
        ctx.beginPath(); ctx.moveTo(cx + sd * Rl * 0.10, cy - Rl * 0.14); ctx.lineTo(cx + sd * Rl * 0.36, cy - Rl * 0.20); ctx.lineTo(cx + sd * Rl * 0.34, cy - Rl * 0.10); ctx.lineTo(cx + sd * Rl * 0.14, cy - Rl * 0.04); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.arc(cx + sd * Rl * 0.22, cy - Rl * 0.02, Rl * 0.065, 0, TAU); ctx.fill();
      });
      ctx.beginPath(); ctx.moveTo(cx - Rl * 0.12, cy + Rl * 0.20); ctx.lineTo(cx + Rl * 0.12, cy + Rl * 0.20); ctx.lineTo(cx, cy + Rl * 0.34); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#3a1c08'; ctx.lineWidth = Math.max(1, Rl * 0.06);
      ctx.beginPath(); ctx.moveTo(cx, cy + Rl * 0.34); ctx.lineTo(cx, cy + Rl * 0.44); ctx.moveTo(cx - Rl * 0.22, cy + Rl * 0.46); ctx.quadraticCurveTo(cx, cy + Rl * 0.58, cx + Rl * 0.22, cy + Rl * 0.46); ctx.stroke();
      /* 왕관 */
      ctx.fillStyle = '#ffe27a'; ctx.strokeStyle = pal.outline; ctx.lineWidth = Math.max(1.1, Rl * 0.06); ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - Rl * 0.34, cy - Rl * 0.56); ctx.lineTo(cx - Rl * 0.40, cy - Rl * 0.96); ctx.lineTo(cx - Rl * 0.15, cy - Rl * 0.76); ctx.lineTo(cx, cy - Rl * 1.02); ctx.lineTo(cx + Rl * 0.15, cy - Rl * 0.76); ctx.lineTo(cx + Rl * 0.40, cy - Rl * 0.96); ctx.lineTo(cx + Rl * 0.34, cy - Rl * 0.56);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (dc === 'tiger') {
      var Rt = Math.min(hh * 0.42, ww * 0.42, 21);
      ctx.lineJoin = 'round';
      [-1, 1].forEach(function (sd) {
        ctx.fillStyle = '#e07a12'; ctx.strokeStyle = pal.outline; ctx.lineWidth = Math.max(1.2, Rt * 0.07);
        ctx.beginPath(); ctx.arc(cx + sd * Rt * 0.50, cy - Rt * 0.42, Rt * 0.26, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#2a1606'; ctx.beginPath(); ctx.arc(cx + sd * Rt * 0.50, cy - Rt * 0.42, Rt * 0.13, 0, TAU); ctx.fill();
      });
      var tg = ctx.createRadialGradient(cx - Rt * 0.2, cy - Rt * 0.2, Rt * 0.1, cx, cy, Rt * 0.8);
      tg.addColorStop(0, '#ffb23c'); tg.addColorStop(0.6, '#f08a1c'); tg.addColorStop(1, '#b4500a');
      ctx.fillStyle = tg; ctx.beginPath(); ctx.arc(cx, cy, Rt * 0.74, 0, TAU); ctx.fill(); ctx.strokeStyle = pal.outline; ctx.lineWidth = Math.max(1.4, Rt * 0.08); ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, Rt * 0.70, 0, TAU); ctx.clip();
      ctx.fillStyle = '#1a0f06';
      [-1, 0, 1].forEach(function (k) {
        var fx = cx + k * Rt * 0.24, fw = Rt * 0.11;
        ctx.beginPath(); ctx.moveTo(fx - fw, cy - Rt * 0.72); ctx.lineTo(fx + fw, cy - Rt * 0.72); ctx.lineTo(fx + (k === 0 ? 0 : k * Rt * 0.05), cy - Rt * 0.30 - (k === 0 ? Rt * 0.05 : 0)); ctx.closePath(); ctx.fill();
      });
      [-1, 1].forEach(function (sd) {
        for (var ck = 0; ck < 2; ck++) {
          var sy = cy - Rt * 0.06 + ck * Rt * 0.28;
          ctx.beginPath(); ctx.moveTo(cx + sd * Rt * 0.72, sy - Rt * 0.09); ctx.lineTo(cx + sd * Rt * 0.40, sy); ctx.lineTo(cx + sd * Rt * 0.72, sy + Rt * 0.10); ctx.closePath(); ctx.fill();
        }
      });
      ctx.fillStyle = '#fff3dc';
      ctx.beginPath(); ctx.ellipse(cx, cy + Rt * 0.36, Rt * 0.40, Rt * 0.28, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx - Rt * 0.30, cy + Rt * 0.20, Rt * 0.20, Rt * 0.16, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx + Rt * 0.30, cy + Rt * 0.20, Rt * 0.20, Rt * 0.16, 0, 0, TAU); ctx.fill();
      [-1, 1].forEach(function (sd) {
        ctx.fillStyle = '#fff6c8'; ctx.beginPath(); ctx.ellipse(cx + sd * Rt * 0.28, cy - Rt * 0.10, Rt * 0.16, Rt * 0.11, sd * 0.25, 0, TAU); ctx.fill();
        ctx.fillStyle = '#0b0e18'; ctx.beginPath(); ctx.ellipse(cx + sd * Rt * 0.28, cy - Rt * 0.10, Rt * 0.055, Rt * 0.095, 0, 0, TAU); ctx.fill();
      });
      ctx.fillStyle = '#2a1606'; ctx.beginPath(); ctx.moveTo(cx - Rt * 0.12, cy + Rt * 0.24); ctx.lineTo(cx + Rt * 0.12, cy + Rt * 0.24); ctx.lineTo(cx, cy + Rt * 0.38); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#2a1606'; ctx.lineWidth = Math.max(1, Rt * 0.055);
      ctx.beginPath(); ctx.moveTo(cx, cy + Rt * 0.38); ctx.lineTo(cx, cy + Rt * 0.48); ctx.moveTo(cx - Rt * 0.24, cy + Rt * 0.44); ctx.quadraticCurveTo(cx - Rt * 0.10, cy + Rt * 0.56, cx, cy + Rt * 0.48); ctx.quadraticCurveTo(cx + Rt * 0.10, cy + Rt * 0.56, cx + Rt * 0.24, cy + Rt * 0.44); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }
  function drawDecalLayer(ctx, v) {
    var o = SAVE_OVERRIDE || save;
    var dc = o && o.decal;
    if (!dc || dc === 'none' || !DECALS[dc]) return;
    if (ART_MOTOS[v.shape]) return;
    drawDecal(ctx, v, dc, o.paint || 'red');
  }

  /* ══ 차체 장갑(parts.armor Lv.1~5) 외형: 매드맥스식 두꺼운 철갑 ══════════ */
  function armSteel(ctx, y0, y1, tone) {
    var g = ctx.createLinearGradient(0, y0, 0, y1);
    if (tone === 'dark') { g.addColorStop(0, '#b7c4d8'); g.addColorStop(0.32, '#6c7a92'); g.addColorStop(0.72, '#47526a'); g.addColorStop(1, '#232b3c'); }
    else if (tone === 'olive') { g.addColorStop(0, '#dfe8cf'); g.addColorStop(0.32, '#8d9d7c'); g.addColorStop(0.72, '#5b6a4e'); g.addColorStop(1, '#2f3928'); }
    else if (tone === 'rust') { g.addColorStop(0, '#d9b48a'); g.addColorStop(0.35, '#966a3e'); g.addColorStop(1, '#4c3018'); }
    else { g.addColorStop(0, '#eef4fc'); g.addColorStop(0.34, '#aebdd2'); g.addColorStop(0.72, '#7b8ba3'); g.addColorStop(1, '#3c475c'); }
    return g;
  }
  function armPlate(ctx, x, y, w, h, r, tone, lw) {
    if (w <= 0 || h <= 0) return;
    ctx.save();
    ctx.fillStyle = armSteel(ctx, y, y + h, tone);
    rr(ctx, x, y, w, h, r == null ? 4 : r); ctx.fill();
    ctx.lineWidth = lw == null ? 2.2 : lw; ctx.strokeStyle = '#070b14'; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.30)'; ctx.fillRect(x + Math.min(4, w * 0.2), y + 2, Math.max(0, w - Math.min(8, w * 0.4)), Math.min(2.4, h * 0.16));
    ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fillRect(x + 2, y + h - Math.min(3.4, h * 0.2), Math.max(0, w - 4), Math.min(2.6, h * 0.16));
    ctx.restore();
  }
  function armRivets(ctx, x0, x1, y, n, r) {
    if (n < 1) return;
    for (var i = 0; i < n; i++) {
      var x = n === 1 ? (x0 + x1) / 2 : x0 + (x1 - x0) * (i / (n - 1));
      ctx.fillStyle = '#1e2536'; ctx.beginPath(); ctx.arc(x, y, (r || 2) + 0.9, 0, TAU); ctx.fill();
      ctx.fillStyle = '#e9f1ff'; ctx.beginPath(); ctx.arc(x - 0.45, y - 0.55, r || 2, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(20,26,40,.55)'; ctx.beginPath(); ctx.arc(x + 0.55, y + 0.55, (r || 2) * 0.55, 0, TAU); ctx.fill();
    }
  }
  function armWeld(ctx, x0, y0, x1, y1, col) {
    ctx.save();
    ctx.fillStyle = col || 'rgba(255,214,130,.62)';
    var n = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / 7));
    for (var i = 0; i < n; i++) {
      var t = (i + 0.5) / n, px = x0 + (x1 - x0) * t, py = y0 + (y1 - y0) * t;
      ctx.beginPath(); ctx.arc(px, py, 1.5 + (i % 2) * 0.8, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  function armSpike(ctx, x, y, len, half, dir) {
    ctx.beginPath();
    ctx.moveTo(x, y - half); ctx.lineTo(x + dir * len, y); ctx.lineTo(x, y + half); ctx.closePath();
    ctx.fillStyle = '#dfe8f6'; ctx.fill();
    ctx.strokeStyle = '#070b14'; ctx.lineWidth = 1.8; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.65)';
    ctx.beginPath(); ctx.moveTo(x + dir * 2, y - half * 0.55); ctx.lineTo(x + dir * len * 0.72, y - half * 0.08); ctx.lineTo(x + dir * 2, y); ctx.closePath(); ctx.fill();
  }
  function armHazard(ctx, x, y, w, h, colA, colB) {
    ctx.save();
    rr(ctx, x, y, w, h, 2); ctx.clip();
    ctx.fillStyle = colA || '#e8b62a'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = colB || '#151a26';
    for (var i = -h; i < w + h; i += 9) {
      ctx.beginPath(); ctx.moveTo(x + i, y + h); ctx.lineTo(x + i + 5, y + h); ctx.lineTo(x + i + 5 + h, y); ctx.lineTo(x + i + h, y); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  /* ══ zr16: 차종별 맞춤 장갑 (18차종 · 5개 차체 클래스) ══════════════════════════
     같은 장갑이라도 차체 윤곽을 따라 모양이 달라진다.
       mini(경차)               : 본체 색·윤곽이 남는 얇은 립/스트랩/경량 프레임
       sport(승용·머슬·슈퍼)     : 낮은 에어로 스커트·루버·슬림 스플리터·디퓨저
       offroad(SUV·픽업·지프·험비·버기): 롤케이지·불바·펜더 플레어·록 슬라이더
       heavy(트럭·버스·소방차·화물): 각진 공업용 빔·측면 슬랫·도저 가드
       mil(장갑차·MLRS·탱크·슈퍼탱크): 경사 장갑판·리벳·헤비 사이드 스커트·ERA ── */
  var ARMOR_ART = {
    compact:   { cls: 'mini',    roofY: -33, roofX0: -34, roofX1: 4,   windX0: 10, windX1: 34, hoodY: -11, noseX: 63,  noseTop: -6,  noseBot: 14, tailX: -64,  tailTop: -14, winY0: -29, winY1: -13, winX0: -52, winX1: 26, sillY: 10, glassRearX0: -50, glassRearX1: -19 },
    sedan:     { cls: 'sport',   roofY: -29, roofX0: -24, roofX1: 12,  windX0: 20, windX1: 42, hoodY: -9,  noseX: 75,  noseTop: -5,  noseBot: 15, tailX: -75,  tailTop: -8,  winY0: -25, winY1: -11, winX0: -39, winX1: 38, sillY: 11, glassRearX0: -40, glassRearX1: -4 },
    muscle:    { cls: 'sport',   roofY: -25, roofX0: -16, roofX1: 8,   windX0: 12, windX1: 28, hoodY: -7,  noseX: 87,  noseTop: -4,  noseBot: 15, tailX: -88,  tailTop: -9,  winY0: -24, winY1: -10, winX0: -42, winX1: 26, sillY: 11, glassRearX0: -44, glassRearX1: -2 },
    super:     { cls: 'sport',   roofY: -22, roofX0: -20, roofX1: 6,   windX0: 8,  windX1: 30, hoodY: -6,  noseX: 91,  noseTop: -2,  noseBot: 14, tailX: -92,  tailTop: -9,  winY0: -21, winY1: -11, winX0: -18, winX1: 24, sillY: 10, glassRearX0: -48, glassRearX1: -16 },
    suv:       { cls: 'offroad', roofY: -32, roofX0: -36, roofX1: 18,  windX0: 24, windX1: 44, hoodY: -9,  noseX: 84,  noseTop: -5,  noseBot: 15, tailX: -82,  tailTop: -18, winY0: -28, winY1: -18, winX0: -70, winX1: 30, sillY: 10, glassRearX0: -70, glassRearX1: 12 },
    pickup:    { cls: 'offroad', roofY: -28, roofX0: -12, roofX1: 16,  windX0: 18, windX1: 30, hoodY: -9,  noseX: 86,  noseTop: -3,  noseBot: 15, tailX: -85,  tailTop: -12, winY0: -26, winY1: -11, winX0: -14, winX1: 24, sillY: 11, glassRearX0: -14, glassRearX1: 14, bedX0: -82, bedX1: -20, bedY: -12 },
    jeep:      { cls: 'offroad', roofY: -27, roofX0: -74, roofX1: 12,  windX0: 16, windX1: 24, hoodY: -10, noseX: 84,  noseTop: -5,  noseBot: 15, tailX: -80,  tailTop: -12, winY0: -31, winY1: -13, winX0: 16,  winX1: 24, sillY: 10, glassRearX0: -70, glassRearX1: -8 },
    humvee:    { cls: 'offroad', roofY: -40, roofX0: -26, roofX1: 40,  windX0: 40, windX1: 62, hoodY: -12, noseX: 88,  noseTop: -7,  noseBot: 16, tailX: -86,  tailTop: -22, winY0: -35, winY1: -18, winX0: -62, winX1: 46, sillY: 12, glassRearX0: -62, glassRearX1: 40 },
    buggy:     { cls: 'offroad', roofY: -14, roofX0: -20, roofX1: 8,   windX0: 18, windX1: 28, hoodY: -7,  noseX: 68,  noseTop: -2,  noseBot: 14, tailX: -66,  tailTop: -8,  winY0: -40, winY1: -14, winX0: 4,   winX1: 26, sillY: 11, glassRearX0: -20, glassRearX1: 8 },
    truck:     { cls: 'heavy',   roofY: -33, roofX0: 14, roofX1: 86,  windX0: 86, windX1: 108, hoodY: -8, noseX: 110, noseTop: -8,  noseBot: 17, tailX: -109, tailTop: -39, winY0: -29, winY1: -10, winX0: 44,  winX1: 104, sillY: 13, cargoX0: -109, cargoX1: 8,  cargoTop: -39, cargoBot: 13, glassRearX0: 44, glassRearX1: 82, stackX: 13 },
    bigtruck:  { cls: 'heavy',   roofY: -50, roofX0: 8,  roofX1: 70,  windX0: 70, windX1: 112, hoodY: -30, noseX: 126, noseTop: -10, noseBot: 19, tailX: -129, tailTop: -51, winY0: -44, winY1: -14, winX0: 52,  winX1: 120, sillY: 14, cargoX0: -129, cargoX1: 0, cargoTop: -51, cargoBot: 13, glassRearX0: 52, glassRearX1: 94, stackX: -3 },
    schoolbus: { cls: 'heavy',   roofY: -41, roofX0: 88, roofX1: 114, windX0: 96, windX1: 114, hoodY: -38, noseX: 118, noseTop: -30, noseBot: 17, tailX: -118, tailTop: -41, winY0: -34, winY1: -17, winX0: -100, winX1: 112, sillY: 10, cargoX0: -114, cargoX1: 88, cargoTop: -41, cargoBot: 12, glassRearX0: -100, glassRearX1: 90, roofAvoid: [62, 108] },
    firetruck: { cls: 'heavy',   roofY: -42, roofX0: 84, roofX1: 110, windX0: 92, windX1: 110, hoodY: -40, noseX: 114, noseTop: -32, noseBot: 17, tailX: -114, tailTop: -42, winY0: -36, winY1: -16, winX0: -110, winX1: 104, sillY: 11, cargoX0: -110, cargoX1: 84, cargoTop: -42, cargoBot: 12, glassRearX0: -110, glassRearX1: 84, roofAvoid: [-104, 76] },
    miltruck:  { cls: 'heavy',   roofY: -38, roofX0: 16, roofX1: 70,  windX0: 70, windX1: 102, hoodY: -12, noseX: 106, noseTop: -2,  noseBot: 17, tailX: -113, tailTop: -40, winY0: -32, winY1: -14, winX0: 20,  winX1: 90,  sillY: 11, cargoX0: -113, cargoX1: 14, cargoTop: -40, cargoBot: 12, glassRearX0: 20, glassRearX1: 76 },
    apc:       { cls: 'mil',     roofY: -24, roofX0: -42, roofX1: 30,  windX0: 34, windX1: 86, hoodY: -8,  noseX: 104, noseTop: 4,   noseBot: 16, tailX: -108, tailTop: -8,  winY0: -16, winY1: -6,  winX0: -80, winX1: 90,  sillY: 14, skirt: 'wheel' },
    mlrs:      { cls: 'mil',     roofY: -24, roofX0: -60, roofX1: 30,  windX0: 34, windX1: 86, hoodY: -8,  noseX: 104, noseTop: 4,   noseBot: 16, tailX: -108, tailTop: -8,  winY0: -16, winY1: -6,  winX0: -80, winX1: 90,  sillY: 14, skirt: 'wheel', roofAvoid: [-86, 14] },
    tank:      { cls: 'mil',     roofY: -22, roofX0: -60, roofX1: 34,  windX0: 36, windX1: 100, hoodY: -4, noseX: 115, noseTop: 8,   noseBot: 18, tailX: -112, tailTop: -6,  winY0: -18, winY1: -8,  winX0: -60, winX1: 90,  sillY: 18, skirt: 'track', roofAvoid: [-50, 34] },
    supertank: { cls: 'mil',     roofY: -26, roofX0: -70, roofX1: 40,  windX0: 44, windX1: 116, hoodY: -4, noseX: 131, noseTop: 8,   noseBot: 20, tailX: -128, tailTop: -8, winY0: -22, winY1: -10, winX0: -70, winX1: 110, sillY: 20, skirt: 'track', roofAvoid: [-60, 40] }
  };

  function armGeom(v) {
    var A = ARMOR_ART[v.shape];
    if (!A) return null;
    var L = v.len / 2, by = v.axleY + 5, R = v.wheelR;
    var wTop = v.axleY + v.restExt - R;
    return {
      s: v.shape, cls: A.cls, A: A, L: L, xr: -L, xf: L, by: by, R: R,
      w0: -v.wb / 2, w1: v.wb / 2, wTop: wTop, wcy: wTop + R - 3, roofY: A.roofY, H: by - A.roofY
    };
  }
  function armPolyPath(ctx, pts) {
    ctx.beginPath();
    for (var i = 0; i < pts.length; i++) { if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]); else ctx.lineTo(pts[i][0], pts[i][1]); }
    ctx.closePath();
  }
  function armPath(ctx, pts) {
    ctx.beginPath();
    for (var i = 0; i < pts.length; i++) { if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]); else ctx.lineTo(pts[i][0], pts[i][1]); }
  }
  function armQuad(ctx, pts, tone, lw) {
    var y0 = 1e9, y1 = -1e9;
    for (var i = 0; i < pts.length; i++) { if (pts[i][1] < y0) y0 = pts[i][1]; if (pts[i][1] > y1) y1 = pts[i][1]; }
    ctx.save();
    ctx.fillStyle = armSteel(ctx, y0, Math.max(y1, y0 + 1), tone);
    armPolyPath(ctx, pts); ctx.fill();
    ctx.strokeStyle = '#070b14'; ctx.lineWidth = lw == null ? 2.2 : lw; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.restore();
  }
  function armTubeCols(tone) {
    if (tone === 'rust') return ['#e0bd90', '#9a6c3e'];
    if (tone === 'olive') return ['#cdd9b8', '#7b8a66'];
    if (tone === 'dark') return ['#b9c6da', '#69778f'];
    return ['#f0f5fc', '#aebdd2'];
  }
  function armTube(ctx, pts, w, tone) {
    var c = armTubeCols(tone);
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = '#070b14'; ctx.lineWidth = w + 3.2; armPath(ctx, pts); ctx.stroke();
    ctx.strokeStyle = c[1]; ctx.lineWidth = w; armPath(ctx, pts); ctx.stroke();
    ctx.strokeStyle = c[0]; ctx.globalAlpha = 0.9; ctx.lineWidth = Math.max(1.1, w * 0.32);
    ctx.save(); ctx.translate(0, -Math.max(0.8, w * 0.15)); armPath(ctx, pts); ctx.stroke(); ctx.restore();
    ctx.restore();
  }
  function armArcTube(ctx, cx, cy, r, a0, a1, w, tone) {
    var c = armTubeCols(tone);
    ctx.save(); ctx.lineCap = 'round';
    ctx.strokeStyle = '#070b14'; ctx.lineWidth = w + 3.2; ctx.beginPath(); ctx.arc(cx, cy, r, a0, a1); ctx.stroke();
    ctx.strokeStyle = c[1]; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(cx, cy, r, a0, a1); ctx.stroke();
    ctx.strokeStyle = c[0]; ctx.globalAlpha = 0.9; ctx.lineWidth = Math.max(1.1, w * 0.32);
    ctx.beginPath(); ctx.arc(cx, cy, r - w * 0.12, a0 + 0.08, a1 - 0.08); ctx.stroke();
    ctx.restore();
  }
  function armFender(ctx, cx, cy, R, tone, w) { armArcTube(ctx, cx, cy, R + 4.2, Math.PI + 0.42, TAU - 0.42, w || 4.2, tone); }
  function armXStrap(ctx, x0, x1, y0, y1, tone) {
    ctx.save(); ctx.lineCap = 'round';
    ctx.strokeStyle = '#070b14'; ctx.lineWidth = 5.2;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.moveTo(x1, y0); ctx.lineTo(x0, y1); ctx.stroke();
    ctx.strokeStyle = tone === 'rust' ? '#b07a42' : '#aab8ce'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.moveTo(x1, y0); ctx.lineTo(x0, y1); ctx.stroke();
    ctx.restore();
  }
  function armLouver(ctx, x0, x1, y, h, n, tone, skew) {
    var t = Math.max(2.6, (h / n) * 0.55);
    for (var i = 0; i < n; i++) {
      var yy = y + (h - t) * (n === 1 ? 0 : i / (n - 1));
      armQuad(ctx, [[x0, yy + (skew || 0)], [x1, yy], [x1, yy + t], [x0, yy + t + (skew || 0)]], tone, 1.7);
    }
  }
  function armSlats(ctx, x0, x1, y0, y1, n, tone, w) {
    for (var i = 0; i < n; i++) {
      var xx = x0 + (x1 - x0) * (n === 1 ? 0.5 : i / (n - 1));
      armPlate(ctx, xx - w / 2, y0, w, y1 - y0, 1.4, tone, 1.6);
    }
  }
  function armEraRow(ctx, x0, y0, x1, n, bw, bh, tone) {
    for (var i = 0; i < n; i++) {
      var bx = n === 1 ? (x0 + x1 - bw) / 2 : x0 + (x1 - x0 - bw) * (i / (n - 1));
      ctx.save();
      ctx.fillStyle = armSteel(ctx, y0, y0 + bh, tone || 'olive');
      rr(ctx, bx, y0, bw, bh, 2); ctx.fill();
      ctx.strokeStyle = '#060a12'; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.34)'; ctx.fillRect(bx + 1.5, y0 + 1.3, Math.max(0, bw - 3), 1.8);
      ctx.fillStyle = '#e8b62a'; ctx.fillRect(bx + bw * 0.42, y0 - 1.2, Math.max(2.4, bw * 0.14), 3.2);
      ctx.restore();
    }
  }
  function armHitFlash(ctx, x, y, w, h, hit) {
    if (!hit || hit < 0.05) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,255,255,' + (0.55 * clamp(hit, 0, 1)).toFixed(2) + ')';
    rr(ctx, x, y, w, h, 3); ctx.fill(); ctx.restore();
  }
  function armWearMarks(ctx, x, y, w, h, dmg) {
    if (dmg <= 0.28) return;
    ctx.save(); ctx.strokeStyle = 'rgba(10,12,22,.85)'; ctx.lineWidth = 1.7; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(x + w * 0.25, y + h * 0.1); ctx.lineTo(x + w * 0.55, y + h * 0.42); ctx.lineTo(x + w * 0.32, y + h * 0.68); ctx.stroke();
    if (dmg > 0.58) {
      ctx.beginPath(); ctx.moveTo(x + w * 0.75, y + h * 0.92); ctx.lineTo(x + w * 0.5, y + h * 0.56); ctx.lineTo(x + w * 0.82, y + h * 0.24); ctx.stroke();
      ctx.fillStyle = 'rgba(12,14,24,.3)'; ctx.beginPath(); ctx.ellipse(x + w * 0.5, y + h * 0.8, w * 0.26, Math.max(2, h * 0.1), 0.2, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  function armRoofSeg(ctx, x0, x1, A, y, h, tone, lw) {
    /* 지붕 위 장비(사다리·경광등)를 피해서 구간을 나눠 그린다 */
    var av = A.roofAvoid;
    if (!av) { armPlate(ctx, x0, y, x1 - x0, h, 2, tone, lw); return; }
    if (av[0] > x0) armPlate(ctx, x0, y, Math.min(av[0], x1) - x0, h, 2, tone, lw);
    if (av[1] < x1) armPlate(ctx, Math.max(av[1], x0), y, x1 - Math.max(av[1], x0), h, 2, tone, lw);
  }

  /* ─────────────────────────── 차체 장갑: MINI (경차) ─────────────────────── */
  function armBodyMini(ctx, g, ar, t) {
    var A = g.A, by = g.by, roofY = A.roofY, L = g.L, xr = g.xr;
    var winY0 = A.winY0, winY1 = A.winY1, winX0 = A.winX0, winX1 = A.winX1;
    var tone = ar >= 5 ? 'dark' : 'std';
    var rwX0 = winX0 + 2, rwX1 = -L * 0.30, fwX0 = -L * 0.22, fwX1 = winX1 - 4;
    if (ar === 1) {
      armXStrap(ctx, rwX0 + 2, rwX1 - 1, winY0 + 2, winY1 - 1, 'rust');
      armXStrap(ctx, fwX0 + 2, fwX1 - 3, winY0 + 2, winY1 - 1, 'rust');
      armPlate(ctx, A.roofX0, roofY - 2.5, A.roofX1 - A.roofX0, 4, 2, 'rust', 1.6);
      armPlate(ctx, A.windX1 - 8, A.hoodY - 4, 16, 4, 1.5, 'rust', 1.5);
      armPlate(ctx, -L * 0.60, -13, 6, 22, 2, 'rust', 1.5);
      return;
    }
    if (ar === 2) {
      armPlate(ctx, -L * 0.82, winY1 + 0.5, L * 0.48, 10.5, 2.5, 'std', 2);
      armPlate(ctx, -L * 0.28, winY1 + 0.5, L * 0.66, 10.5, 2.5, 'std', 2);
      armWeld(ctx, -L * 0.80, winY1 + 2, -L * 0.36, winY1 + 2);
      armWeld(ctx, -L * 0.26, winY1 + 2, L * 0.36, winY1 + 2);
      armRivets(ctx, -L * 0.78, -L * 0.38, winY1 + 7.5, 3, 1.5);
      armRivets(ctx, -L * 0.24, L * 0.34, winY1 + 7.5, 4, 1.5);
      armPlate(ctx, A.roofX0 - 1, roofY - 3.2, (A.roofX1 - A.roofX0) + 4, 4.5, 2, 'std', 1.8);
      armRivets(ctx, A.roofX0 + 4, A.roofX1 - 2, roofY - 0.9, 4, 1.4);
      armPlate(ctx, A.windX1 - 6, A.hoodY - 4.4, 18, 4.5, 1.8, 'std', 1.6);
      return;
    }
    /* Lv.3+: 경량 프레임 케이지 — 색·윤곽 위에 가는 강철 프레임만 얹는다 */
    var railY = roofY - (ar >= 5 ? 5.5 : (ar >= 4 ? 4.5 : 3.4));
    armTube(ctx, [[A.roofX0 - 3, roofY + 3], [A.roofX0 + 1, railY + 1.4], [A.roofX1 - 1, railY + 1.4], [A.windX0 + 1, roofY - 1], [A.windX1 - 2, A.hoodY + 1]], 4, tone);
    armTube(ctx, [[-L * 0.74, roofY + 3.5], [-L * 0.74, by - 6]], 3.4, tone);
    armTube(ctx, [[-L * 0.22, roofY + 2.5], [-L * 0.22, by - 6]], 3.4, tone);
    armPlate(ctx, -L * 0.78, winY1 + 0.5, L * 0.46, 8.5, 2.2, tone, 1.9);
    armPlate(ctx, -L * 0.25, winY1 + 0.5, L * 0.62, 8.5, 2.2, tone, 1.9);
    armRivets(ctx, -L * 0.75, -L * 0.34, winY1 + 4.6, 3, 1.4);
    armRivets(ctx, -L * 0.22, L * 0.34, winY1 + 4.6, 4, 1.4);
    armFender(ctx, g.w0, g.wcy, g.R, tone, ar >= 5 ? 5 : 4);
    armFender(ctx, g.w1, g.wcy, g.R, tone, ar >= 5 ? 5 : 4);
    if (ar >= 4) {
      armTube(ctx, [[rwX0 + 9, winY0], [rwX0 + 9, winY1 - 1]], 2.3, 'std');
      armTube(ctx, [[rwX0 + 19, winY0], [rwX0 + 19, winY1 - 1]], 2.3, 'std');
      armTube(ctx, [[fwX0 + 12, winY0], [fwX0 + 12, winY1 - 1]], 2.3, 'std');
      armTube(ctx, [[fwX0 + 26, winY0], [fwX0 + 26, winY1 - 1]], 2.3, 'std');
      armPlate(ctx, A.roofX1 - 24, railY - 4.6, 26, 4.4, 2, 'dark', 1.6);
      ctx.save(); ctx.fillStyle = '#ffe27a'; ctx.beginPath(); ctx.arc(A.roofX1 - 17, railY - 2.4, 2.2, 0, TAU); ctx.arc(A.roofX1 - 5, railY - 2.4, 2.2, 0, TAU); ctx.fill(); ctx.restore();
      armEraRow(ctx, -L * 0.68, winY1 + 11, L * 0.32, 3, 15, 6, 'olive');
    } else {
      armTube(ctx, [[fwX0 + 12, winY0 + 1], [fwX0 + 12, winY1 - 1]], 2.3, 'std');
      armTube(ctx, [[fwX0 + 26, winY0 + 1], [fwX0 + 26, winY1 - 1]], 2.3, 'std');
    }
    if (ar >= 5) {
      armEraRow(ctx, A.roofX0 + 14, railY - 10.5, A.roofX1 - 26, 3, 15, 6.5, 'olive');
      armEraRow(ctx, -L * 0.80, winY1 + 18.5, L * 0.36, 5, 15, 6.2, 'olive');
      armPlate(ctx, -L * 0.82, by - 4.5, L * 1.16, 3.4, 1.2, 'dark', 1.4);
      armHazard(ctx, -L * 0.82, winY1 + 25.5, 14, 4.2, '#e8b62a', '#151a26');
      armHazard(ctx, L * 0.32, winY1 + 25.5, 14, 4.2, '#e8b62a', '#151a26');
    }
  }

  /* ─────────────────────────── 차체 장갑: SPORT (승용·머슬·슈퍼) ───────────── */
  function armBodySport(ctx, g, ar, t) {
    var A = g.A, by = g.by, roofY = A.roofY, L = g.L, xr = g.xr, xf = g.xf;
    var gr0 = A.glassRearX0, gr1 = A.glassRearX1;
    var tone = ar >= 2 ? 'dark' : 'rust';
    if (ar === 1) {
      armPlate(ctx, A.windX1 + 4, A.hoodY - 3.6, (A.noseX - A.windX1) * 0.5, 3.6, 1.5, 'rust', 1.5);
      armLouver(ctx, gr0, gr1, roofY + 3, 11, 3, 'rust', -2.5);
      armPlate(ctx, -L * 0.62, by - 7, L * 1.24, 4, 1.5, 'rust', 1.4);
      armPlate(ctx, xr + 2, A.tailTop - 2.5, 12, 3.4, 1.5, 'rust', 1.5);
      return;
    }
    /* 루버(뒷유리·뒤 데크) — 스포츠카 특유의 낮은 슬랫 */
    var lvN = ar === 2 ? 4 : (ar === 3 ? 5 : 6);
    var lvH = ar === 2 ? 14 : (ar === 3 ? 17 : 19);
    armLouver(ctx, gr0, gr1, roofY + (ar === 2 ? 1.5 : 0.5), lvH, lvN, tone, -3);
    /* 루프 스트립 (슬림) */
    armPlate(ctx, A.roofX0, roofY - (ar >= 4 ? 4.6 : 3.2), A.roofX1 - A.roofX0, 3.4, 1.5, tone, 1.6);
    /* 보닛 벤트(루버) */
    var hv0 = A.windX1 + (A.noseX - A.windX1) * 0.26, hv1 = A.windX1 + (A.noseX - A.windX1) * 0.62;
    armLouver(ctx, hv0, hv1, A.hoodY - 2.6, ar >= 4 ? 6 : 4.4, ar >= 4 ? 3 : 2, tone, 0.8);
    /* 펜더 립 (바퀴 아치) */
    armFender(ctx, g.w0, g.wcy, g.R, tone, ar >= 4 ? 4.2 : 3.4);
    armFender(ctx, g.w1, g.wcy, g.R, tone, ar >= 4 ? 4.2 : 3.4);
    if (ar >= 3) {
      /* 리어 윙 (로우) */
      var wy = A.tailTop - (ar >= 5 ? 15 : (ar >= 4 ? 12 : 9.5));
      armPlate(ctx, xr - 5, wy, 22, 3.6, 1.6, 'dark', 1.7);
      if (ar >= 4) { armQuad(ctx, [[xr - 5, wy], [xr - 10, wy - 4], [xr - 10, wy + 3], [xr - 5, wy + 3.6]], 'dark', 1.6); armQuad(ctx, [[xr + 17, wy], [xr + 22, wy - 4], [xr + 22, wy + 3.8], [xr + 17, wy + 3.6]], 'dark', 1.6); }
      armTube(ctx, [[xr + 8, wy + 3.4], [xr + 10, A.tailTop - 1]], 2.6, 'dark');
      /* 루프 스쿱 (앞쪽 루프) */
      armQuad(ctx, [[A.roofX1 - 20, roofY - 1], [A.roofX1 - 10, roofY - (ar >= 5 ? 9.5 : 7.5)], [A.roofX1 + 2, roofY - (ar >= 5 ? 8 : 6.2)], [A.roofX1 + 4, roofY - 1]], tone, 1.8);
      /* 사이드 가드 블레이드 (도어 상단 얇게) */
      armPlate(ctx, -L * 0.62, A.winY1 + 1, L * 0.52, 7.5, 2.2, tone, 1.8);
      armPlate(ctx, 4, A.winY1 + 1, L * 0.56, 7.5, 2.2, tone, 1.8);
      armRivets(ctx, -L * 0.60, -L * 0.14, A.winY1 + 4.6, 3, 1.3);
      armRivets(ctx, 8, L * 0.56, A.winY1 + 4.6, 3, 1.3);
    }
    if (ar >= 4) {
      /* 도어 ERA 슬림 3개 */
      armEraRow(ctx, -L * 0.54, A.winY1 + 10, L * 0.40, 3, 14, 5.4, 'olive');
      /* 디퓨저 핀 (후미 하단) — 3부위 후면과 별개로 상단 스포일러 립 */
      armPlate(ctx, xr + 1, A.tailTop - 4, 14, 3.2, 1.4, 'dark', 1.5);
    }
    if (ar >= 5) {
      /* 슬림 장갑 하이퍼: 루버 위 ERA + 루프 ERA + 윈드실드 경사 스트립 */
      armEraRow(ctx, gr0 + 4, roofY - 7, gr1 - 6, 3, 15, 6, 'olive');
      armEraRow(ctx, -L * 0.50, A.winY1 + 16.5, L * 0.36, 4, 14, 5.6, 'olive');
      armQuad(ctx, [[A.windX0 + 2, roofY + 0.5], [A.windX1 - 1, A.hoodY - 2], [A.windX1 - 1, A.hoodY + 3], [A.windX0 + 5, roofY + 4]], 'dark', 1.9);
      armHazard(ctx, -L * 0.62, A.winY1 + 9.2, 12, 4, '#e8b62a', '#151a26');
    }
  }

  /* ─────────────────────────── 차체 장갑: OFFROAD (SUV·픽업·지프·험비·버기) ── */
  function armBodyOffroad(ctx, g, ar, t) {
    var A = g.A, by = g.by, L = g.L, xr = g.xr, xf = g.xf;
    var roofY = A.roofY, rx0 = A.roofX0, rx1 = A.roofX1;
    var isBuggy = (g.s === 'buggy');
    if (isBuggy) { rx0 = -24; rx1 = 12; roofY = -46; }
    var tone = ar <= 1 ? 'rust' : (ar >= 4 ? 'olive' : 'std');
    var extra = isBuggy ? [0, 1, 2.5, 3.5, 4.5, 6] : [0, 2, 4, 6, 9, 15];
    var topY = roofY - extra[ar];
    if (ar === 1) {
      armFender(ctx, g.w0, g.wcy, g.R, 'rust', 4.2); armFender(ctx, g.w1, g.wcy, g.R, 'rust', 4.2);
      armTube(ctx, [[rx0 + 1, roofY + 1.4], [rx0 + 1, topY + 1.6], [rx1 - 1, topY + 1.6], [rx1 - 1, roofY + 1.4]], 3, 'rust');
      armTube(ctx, [[rx0 + 1, (roofY + topY) / 2 + 0.6], [rx1 - 1, (roofY + topY) / 2 + 0.6]], 2.4, 'rust');
      armPlate(ctx, A.windX1 - 4, A.hoodY - 4, 16, 4, 1.6, 'rust', 1.5);
      armPlate(ctx, xr + 1, by - 12, 6, 14, 2, 'rust', 1.6);
      return;
    }
    /* 롤 케이지 (지붕 위로 튀어나온 외장 바) + 루프 랙 */
    var hx0 = rx0 + 2, hx1 = rx1 - 2, midX = (hx0 + hx1) / 2;
    armTube(ctx, [[hx0, roofY + 3], [hx0, topY + 1.6], [hx1, topY + 1.6], [hx1, roofY + 3]], 4.2, tone);
    armTube(ctx, [[midX, roofY + 2], [midX, topY + 1.6]], 3.4, tone);
    if (ar >= 3) armTube(ctx, [[hx0, topY + 3.4], [midX, roofY + 3.2]], 2.8, tone);
    /* 루프 랙 바스켓 */
    var by0 = topY - (ar >= 5 ? 4.6 : 3.6);
    armPlate(ctx, hx0 - 6, by0, (hx1 - hx0) + 12, 3.6, 1.8, tone, 1.8);
    armSlats(ctx, hx0 - 2, hx1 + 2, by0 + 1.6, topY + 2.6, ar >= 4 ? 5 : 3, tone, 3);
    armRivets(ctx, hx0 - 2, hx1 + 2, by0 + 1.8, 4, 1.4);
    /* 펜더 플레어 (굵게) */
    armFender(ctx, g.w0, g.wcy, g.R, tone, ar >= 4 ? 5.4 : 4.6);
    armFender(ctx, g.w1, g.wcy, g.R, tone, ar >= 4 ? 5.4 : 4.6);
    /* 보닛 가운데 플레이트 */
    armPlate(ctx, A.windX1 + 2, A.hoodY - 4.6, (A.noseX - A.windX1) * 0.52, 4.6, 1.8, tone, 1.7);
    /* 도어 상단 가드 */
    armPlate(ctx, -L * 0.62, A.winY1 + 0.5, L * 0.40, 8.5, 2.2, tone, 1.9);
    armPlate(ctx, -L * 0.16, A.winY1 + 0.5, L * 0.44, 8.5, 2.2, tone, 1.9);
    armRivets(ctx, -L * 0.60, -L * 0.26, A.winY1 + 4.6, 3, 1.4);
    armRivets(ctx, -L * 0.14, L * 0.24, A.winY1 + 4.6, 3, 1.4);
    if (g.s === 'pickup') {
      armPlate(ctx, A.bedX0, A.bedY - 4.6, A.bedX1 - A.bedX0, 4.6, 1.8, tone, 1.8);
      armRivets(ctx, A.bedX0 + 4, A.bedX1 - 4, A.bedY - 2.4, 4, 1.4);
    }
    /* 창문 슬랫 가드 (Lv.3+) — 유리 앞에 세로 창살 */
    if (ar >= 3 && !isBuggy && g.s !== 'jeep' && g.s !== 'humvee') {
      var nb = ar >= 4 ? 3 : 2;
      for (var i = 0; i < nb; i++) {
        var bx = A.winX0 + 10 + (A.winX1 - A.winX0 - 20) * (nb === 1 ? 0.5 : i / (nb - 1));
        armTube(ctx, [[bx, A.winY0 + 1], [bx, A.winY1 - 1]], 2.6, tone);
      }
    } else if (ar >= 3 && g.s === 'humvee') {
      for (var j = 0; j < 4; j++) {
        var bx2 = -56 + j * 26;
        armTube(ctx, [[bx2, A.winY0 + 1], [bx2, A.winY1 - 1]], 2.6, tone);
      }
    }
    if (ar >= 4) {
      /* 루프 랙 라이트 바 + 도어 ERA */
      armPlate(ctx, hx1 - 22, by0 - 4.4, 24, 4.2, 1.8, 'dark', 1.6);
      ctx.save(); ctx.fillStyle = '#ffe27a'; ctx.beginPath(); ctx.arc(hx1 - 15, by0 - 2.4, 2.1, 0, TAU); ctx.arc(hx1 - 4, by0 - 2.4, 2.1, 0, TAU); ctx.fill(); ctx.restore();
      armEraRow(ctx, -L * 0.44, A.winY1 + 10.5, L * 0.22, 3, 15, 6, 'olive');
      armPlate(ctx, -L * 0.60, by - 6, L * 0.96, 4, 1.6, 'olive', 1.6);
    }
    if (ar >= 5) {
      armEraRow(ctx, -L * 0.50, A.winY1 + 17.5, L * 0.26, 4, 15, 6.4, 'olive');
      armEraRow(ctx, hx0 + 4, by0 - 10.5, hx1 - 20, 3, 15, 6.2, 'olive');
      armHazard(ctx, -L * 0.60, by - 4.6, 14, 4, '#e8b62a', '#151a26');
      if (g.s === 'pickup') armHazard(ctx, A.bedX1 - 16, A.bedY - 4.4, 14, 4, '#e8b62a', '#151a26');
    }
  }

  /* ─────────────────────────── 차체 장갑: HEAVY (트럭·버스·소방차·화물) ─────── */
  function armBodyHeavy(ctx, g, ar, t) {
    var A = g.A, by = g.by, L = g.L, xr = g.xr, xf = g.xf;
    var s = g.s, isBoxBody = (s === 'schoolbus' || s === 'firetruck');
    var cx0 = A.cargoX0, cx1 = A.cargoX1, cTop = A.cargoTop, cBot = A.cargoBot;
    var tone = ar >= 5 ? 'dark' : (ar >= 4 ? 'std' : 'std');
    var roofY = A.roofY, rx0 = A.roofX0, rx1 = A.roofX1;
    if (ar === 1) {
      armPlate(ctx, rx0 + 2, roofY - 2.6, (rx1 - rx0) - 4, 4, 2, 'rust', 1.6);
      armPlate(ctx, cx0 + 2, cBot - 4, (cx1 - cx0) - 4, 5, 1.6, 'rust', 1.6);
      armWeld(ctx, cx0 + 12, cTop + 8, cx0 + 40, cBot - 12, 'rgba(190,130,70,.85)');
      armWeld(ctx, cx1 - 14, cTop + 8, cx1 - 40, cBot - 12, 'rgba(190,130,70,.85)');
      return;
    }
    /* 화물칸(또는 버스 차체) 측면 슬랫 빔 */
    var slatTop = isBoxBody ? A.winY1 + 2 : cTop + 4;
    var slatBot = cBot - 2;
    var nSlat = clamp(Math.round((cx1 - cx0) / (ar >= 3 ? 26 : 36)), 3, ar >= 3 ? 8 : 5);
    var slatW = ar >= 4 ? 5 : 4;
    if (ar === 2) {
      armPlate(ctx, cx0 + 1, cBot - 5, (cx1 - cx0) - 2, 6, 1.6, 'std', 1.8);
      armSlats(ctx, cx0 + 14, cx1 - 14, slatTop + 8, slatBot - 4, Math.min(nSlat, 3), tone, 4);
      armPlate(ctx, rx0 + 1, roofY - 3.4, (rx1 - rx0) - 2, 4.6, 2, 'std', 1.8);
      armRivets(ctx, rx0 + 5, rx1 - 5, roofY - 1, 4, 1.4);
      armPlate(ctx, A.windX1 - 10, A.hoodY - 4.5, (A.noseX - A.windX1) * 0.7, 4.5, 1.8, 'std', 1.7);
      return;
    }
    /* Lv.3+: 공업용 빔 프레임 — 화물칸 상·하단 I빔 + 세로 슬랫 */
    armPlate(ctx, cx0 + 1, cBot - 7, (cx1 - cx0) - 2, 8, 2, tone, 2.1);
    armRivets(ctx, cx0 + 6, cx1 - 6, cBot - 3, Math.max(4, Math.round((cx1 - cx0) / 24)), 1.8);
    armPlate(ctx, cx0 + 1, cTop + 1, (cx1 - cx0) - 2, isBoxBody ? 5 : 7, 2, tone, 2.1);
    armRivets(ctx, cx0 + 6, cx1 - 6, cTop + (isBoxBody ? 3.5 : 4.5), Math.max(4, Math.round((cx1 - cx0) / 26)), 1.7);
    armSlats(ctx, cx0 + 12, cx1 - 12, slatTop + 3, slatBot - 6, nSlat, tone, slatW);
    if (ar >= 4) {
      var midY = (slatTop + slatBot) / 2;
      armPlate(ctx, cx0 + 4, midY - 2.5, (cx1 - cx0) - 8, 5, 1.6, tone, 1.8);
      armRivets(ctx, cx0 + 10, cx1 - 10, midY, Math.max(4, Math.round((cx1 - cx0) / 28)), 1.6);
      armHazard(ctx, cx0 + 4, cBot - 6.2, 22, 6, '#e8b62a', '#151a26');
      armHazard(ctx, cx1 - 26, cBot - 6.2, 22, 6, '#e8b62a', '#151a26');
    }
    if (ar >= 5) {
      armHazard(ctx, cx0 + 4, cTop + 1.4, 22, 5, '#e8b62a', '#151a26');
      armHazard(ctx, cx1 - 26, cTop + 1.4, 22, 5, '#e8b62a', '#151a26');
      var eraN = clamp(Math.round((cx1 - cx0) / 44), 3, 6);
      armEraRow(ctx, cx0 + 12, slatBot - 16, cx1 - 26, eraN, (cx1 - cx0 - 44) / eraN - 4, 8, 'olive');
    }
    /* 캡(운전석) 루프 장갑 + 창살 + 문짝 상단 판 */
    armRoofSeg(ctx, rx0 + 1, rx1 - 1, A, roofY - (ar >= 5 ? 5.2 : 3.6), ar >= 5 ? 5.2 : 4.4, tone, 1.9);
    armRivets(ctx, rx0 + 6, rx1 - 6, roofY - 1.4, Math.max(3, Math.round((rx1 - rx0) / 22)), 1.5);
    if (ar >= 5) {
      armEraRow(ctx, rx0 + 8, roofY - 12, rx1 - 26, clamp(Math.round((rx1 - rx0) / 36), 2, 4), 16, 6.4, 'olive');
      armEraRow(ctx, -L * 0.60, by - 22, L * 0.24, 3, 16, 6.4, 'olive');
    }
    /* 창살 (운전석 유리 앞 세로 바) */
    var bars = ar >= 4 ? 4 : 3;
    var wx0 = A.glassRearX0, wx1 = A.glassRearX1;
    for (var i = 0; i < bars; i++) {
      var bx = wx0 + (wx1 - wx0) * ((i + 0.5) / bars);
      if (A.stackX != null && Math.abs(bx - A.stackX) < 6) continue;
      armTube(ctx, [[bx, A.winY0 + 1], [bx, A.winY1 - 1]], ar >= 4 ? 3.2 : 2.7, tone);
    }
    if (ar >= 3) {
      /* 캡 상단/하단 가로 프레임 */
      armPlate(ctx, rx0 + 2, A.winY1 + 0.5, (rx1 - rx0) - 4, 6.4, 2, tone, 1.9);
      armRivets(ctx, rx0 + 8, rx1 - 8, A.winY1 + 3.8, Math.max(3, Math.round((rx1 - rx0) / 24)), 1.4);
    }
    if (ar >= 4) {
      armPlate(ctx, A.windX1 - 8, A.hoodY - 4.6, (A.noseX - A.windX1) * 0.8, 5, 2, tone, 1.8);
    }
  }

  /* ─────────────────────────── 차체 장갑: MIL (장갑차·MLRS·탱크·슈퍼탱크) ───── */
  function armBodyMil(ctx, g, ar, t) {
    var A = g.A, by = g.by, L = g.L, xr = g.xr, xf = g.xf;
    var roofY = A.roofY;
    var tone = ar >= 5 ? 'dark' : (ar >= 3 ? 'olive' : 'std');
    var hTop = A.winY0, hBot = A.winY1;
    if (ar === 1) {
      for (var i = 0; i < 3; i++) {
        var x0 = xr + 18 + i * (g.L * 0.62);
        armWeld(ctx, x0, roofY + 6, x0 + 28, by - 8, 'rgba(190,130,70,.85)');
      }
      armPlate(ctx, A.roofX0 + 4, roofY - 2.4, 60, 3.8, 1.8, 'rust', 1.6);
      return;
    }
    /* 경사진 차체 측면 장갑판 (스커트 위 ~ 어깨선) */
    var upY = roofY + 4, loY = A.skirt === 'track' ? roofY + 13 : (g.wTop - 6);
    if (loY < upY + 12) loY = upY + 12;
    if (ar === 2) {
      armPlate(ctx, xr + 12, upY, (xf - 12) - (xr + 12), 12, 3, 'std', 2);
      armRivets(ctx, xr + 18, xf - 18, upY + 6, Math.max(5, Math.round((xf - xr) / 24)), 1.6);
      armQuad(ctx, [[A.noseX - 46, A.noseTop - 10], [A.noseX - 12, A.noseTop - 5], [A.noseX - 2, A.noseTop + 3], [A.noseX - 2, A.noseBot], [A.noseX - 40, A.noseBot], [A.noseX - 52, A.noseTop + 2]], 'std', 2);
      return;
    }
    /* 경사 장갑: 앞 글라시스 + 측면 상단 + 데크 */
    armQuad(ctx, [[A.noseX - 54, A.noseTop - 12], [A.noseX - 12, A.noseTop - 6], [A.noseX + 1, A.noseTop + 4], [A.noseX + 1, A.noseBot], [A.noseX - 42, A.noseBot], [A.noseX - 60, A.noseTop + 2]], tone, 2.3);
    armRivets(ctx, A.noseX - 46, A.noseX - 8, A.noseBot - 5, 4, 1.7);
    armPlate(ctx, xr + 10, upY, (xf - 10) - (xr + 10), loY - upY, 3, tone, 2.2);
    armRivets(ctx, xr + 16, xf - 16, upY + 4.5, Math.max(5, Math.round((xf - xr) / 26)), 1.8);
    armRivets(ctx, xr + 16, xf - 16, loY - 4.5, Math.max(5, Math.round((xf - xr) / 26)), 1.8);
    /* 데크 (지붕) 장갑 — 발사관·포탑·안테나 구간은 피한다 */
    var rd0 = A.roofX0 - 4, rd1 = A.roofX1 + 4;
    if (A.roofAvoid) {
      if (A.roofAvoid[0] > rd0) armPlate(ctx, rd0, roofY - (ar >= 4 ? 5 : 3.4), A.roofAvoid[0] - rd0, 4.4, 2, tone, 1.9);
      if (A.roofAvoid[1] < rd1) armPlate(ctx, A.roofAvoid[1], roofY - (ar >= 4 ? 5 : 3.4), rd1 - A.roofAvoid[1], 4.4, 2, tone, 1.9);
    } else armPlate(ctx, rd0, roofY - (ar >= 4 ? 5 : 3.4), rd1 - rd0, 4.4, 2, tone, 1.9);
    /* 측면 경계 이음선 */
    ctx.save(); ctx.strokeStyle = 'rgba(8,12,22,.55)'; ctx.lineWidth = 1.8;
    var seams = Math.max(2, Math.round((xf - xr) / 70));
    for (var k = 1; k < seams; k++) { var sx = xr + (xf - xr) * (k / seams); ctx.beginPath(); ctx.moveTo(sx, upY + 2); ctx.lineTo(sx, loY - 2); ctx.stroke(); }
    ctx.restore();
    if (ar >= 4) {
      /* 슬랫 케이지 (측면 격자) + ERA 블록 */
      var cageX0 = xr + 14, cageX1 = xf - 18, cageY0 = upY - 2, cageY1 = loY + 2;
      var nBar = clamp(Math.round((cageX1 - cageX0) / 22), 6, 11);
      for (var b = 0; b <= nBar; b++) {
        var bx = cageX0 + (cageX1 - cageX0) * (b / nBar);
        armTube(ctx, [[bx, cageY0], [bx, cageY1]], 2.3, tone);
      }
      armTube(ctx, [[cageX0, cageY0], [cageX1, cageY0]], 2.6, tone);
      armEraRow(ctx, xr + 20, upY + 2, xf - 36, clamp(Math.round((xf - xr) / 52), 3, 6), 20, 7.4, 'olive');
    }
    if (ar >= 5) {
      var eraN = clamp(Math.round((xf - xr) / 42), 4, 7);
      if (A.roofAvoid) {
        if (A.roofAvoid[0] > A.roofX0) armEraRow(ctx, A.roofX0 - 2, roofY - 12.5, A.roofAvoid[0] - 6, Math.max(1, Math.round((A.roofAvoid[0] - A.roofX0) / 38)), 16, 7, 'olive');
        if (A.roofAvoid[1] < A.roofX1) armEraRow(ctx, A.roofAvoid[1] + 2, roofY - 12.5, A.roofX1, Math.max(1, Math.round((A.roofX1 - A.roofAvoid[1]) / 38)), 16, 7, 'olive');
      }
      armEraRow(ctx, xr + 22, upY - 9.4, xf - 38, eraN, 20, 7, 'olive');
      armHazard(ctx, xr + 12, loY - 8, 20, 5.4, '#e8b62a', '#151a26');
      armHazard(ctx, xf - 32, loY - 8, 20, 5.4, '#e8b62a', '#151a26');
    }
  }

  function drawArmorBody(ctx, v, ar, t) {
    ar = clamp(Math.floor(ar || 0), 0, 5);
    if (ar <= 0) return;
    if (ART_MOTOS[v.shape]) return;
    var g = armGeom(v);
    if (!g) return;
    if (g.cls === 'mini') armBodyMini(ctx, g, ar, t);
    else if (g.cls === 'sport') armBodySport(ctx, g, ar, t);
    else if (g.cls === 'offroad') armBodyOffroad(ctx, g, ar, t);
    else if (g.cls === 'heavy') armBodyHeavy(ctx, g, ar, t);
    else armBodyMil(ctx, g, ar, t);
  }

  /* ══ 3부위 장갑(전면·측면·후면) — 차종별 맞춤 장착 ═══════════════════════ */
  function drawArmor3(ctx, v, st, t, c) {
    var c3 = c || S.car;
    if (!c3 || !c3.armorDur || !c3.armorLv) return;
    var lv = c3.armorLv, dur = c3.armorDur, mx = c3.armorMax || {}, hit = c3.armorHit || {};
    var s = v.shape;
    if (ART_MOTOS[s]) {
      armMoto3(ctx, v, lv, dur, mx, hit);
      return;
    }
    var g = armGeom(v);
    if (!g) return;
    if (lv.side > 0 && dur.side > 0) {
      var sd = 1 - clamp(dur.side / Math.max(1, mx.side), 0, 1);
      if (g.cls === 'mini') armPartSideMini(ctx, g, lv.side, sd, hit.side || 0);
      else if (g.cls === 'sport') armPartSideSport(ctx, g, lv.side, sd, hit.side || 0);
      else if (g.cls === 'offroad') armPartSideOffroad(ctx, g, lv.side, sd, hit.side || 0);
      else if (g.cls === 'heavy') armPartSideHeavy(ctx, g, lv.side, sd, hit.side || 0);
      else armPartSideMil(ctx, g, lv.side, sd, hit.side || 0);
    }
    if (lv.front > 0 && dur.front > 0) {
      var fd = 1 - clamp(dur.front / Math.max(1, mx.front), 0, 1);
      if (g.cls === 'mini') armPartFrontMini(ctx, g, lv.front, fd, hit.front || 0);
      else if (g.cls === 'sport') armPartFrontSport(ctx, g, lv.front, fd, hit.front || 0);
      else if (g.cls === 'offroad') armPartFrontOffroad(ctx, g, lv.front, fd, hit.front || 0);
      else if (g.cls === 'heavy') armPartFrontHeavy(ctx, g, lv.front, fd, hit.front || 0);
      else armPartFrontMil(ctx, g, lv.front, fd, hit.front || 0);
    }
    if (lv.rear > 0 && dur.rear > 0) {
      var rd = 1 - clamp(dur.rear / Math.max(1, mx.rear), 0, 1);
      if (g.cls === 'mini') armPartRearMini(ctx, g, lv.rear, rd, hit.rear || 0);
      else if (g.cls === 'sport') armPartRearSport(ctx, g, lv.rear, rd, hit.rear || 0);
      else if (g.cls === 'offroad') armPartRearOffroad(ctx, g, lv.rear, rd, hit.rear || 0);
      else if (g.cls === 'heavy') armPartRearHeavy(ctx, g, lv.rear, rd, hit.rear || 0);
      else armPartRearMil(ctx, g, lv.rear, rd, hit.rear || 0);
    }
  }
  function armMoto3(ctx, v, lv, dur, mx, hit) {
    /* 이륜차(구 아트)용 기존 소형 장갑 */
    var geom;
    if (v.shape === 'moto') geom = { front: { x: 28, top: -26, bot: 4, w: 6 }, side: { x0: -28, x1: 14, y: 2, h: 7 }, rear: { x: -52, top: -16, bot: 10, w: 6 } };
    else if (v.shape === 'bike') geom = { front: { x: 34, top: -14, bot: 6, w: 5 }, side: { x0: -24, x1: 14, y: 2, h: 6 }, rear: { x: -42, top: -12, bot: 8, w: 5 } };
    else geom = { front: { x: 38, top: -12, bot: 6, w: 6 }, side: { x0: -34, x1: 22, y: 3, h: 8 }, rear: { x: -46, top: -14, bot: 10, w: 6 } };
    if (lv.side > 0 && dur.side > 0) { var sd = 1 - clamp(dur.side / Math.max(1, mx.side), 0, 1); drawArmorPlate(ctx, geom.side.x0, geom.side.y, geom.side.x1 - geom.side.x0, geom.side.h, lv.side, sd, false, hit.side || 0); }
    if (lv.front > 0 && dur.front > 0) { var fd = 1 - clamp(dur.front / Math.max(1, mx.front), 0, 1); drawArmorPlate(ctx, geom.front.x, geom.front.top, geom.front.w, geom.front.bot - geom.front.top, lv.front, fd, true, hit.front || 0); }
    if (lv.rear > 0 && dur.rear > 0) { var rd = 1 - clamp(dur.rear / Math.max(1, mx.rear), 0, 1); drawArmorPlate(ctx, geom.rear.x, geom.rear.top, geom.rear.w, geom.rear.bot - geom.rear.top, lv.rear, rd, true, hit.rear || 0); }
  }
  function drawArmorPlate(ctx, x, y, w, h, lvl, dmg, vertical, flash) {
    if (w <= 0 || h <= 0) return;
    var g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, '#eaf1fb'); g.addColorStop(0.45, '#9aa7be'); g.addColorStop(1, '#4c566c');
    ctx.fillStyle = g; rr(ctx, x, y, w, h, 3); ctx.fill();
    ctx.strokeStyle = '#0c101c'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    if (vertical) {
      for (var yy = y + 7; yy < y + h - 4; yy += 11) { ctx.beginPath(); ctx.arc(x + 2.8, yy, 1.4, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(x + w - 2.8, yy, 1.4, 0, TAU); ctx.fill(); }
    } else {
      for (var xx = x + 9; xx < x + w - 6; xx += 18) { ctx.beginPath(); ctx.arc(xx, y + 3.2, 1.4, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(xx, y + h - 3.2, 1.4, 0, TAU); ctx.fill(); }
    }
    if (lvl >= 4) { ctx.fillStyle = 'rgba(255,208,90,.85)'; ctx.fillRect(x + 1, y + h * 0.42, w - 2, 2.4); }
    if (dmg > 0.28) {
      ctx.strokeStyle = 'rgba(10,12,22,.85)'; ctx.lineWidth = 1.7;
      ctx.beginPath(); ctx.moveTo(x + w * 0.28, y + 1); ctx.lineTo(x + w * 0.5, y + h * 0.36); ctx.lineTo(x + w * 0.3, y + h * 0.62); ctx.stroke();
      if (dmg > 0.58) { ctx.beginPath(); ctx.moveTo(x + w * 0.72, y + h); ctx.lineTo(x + w * 0.52, y + h * 0.55); ctx.lineTo(x + w * 0.8, y + h * 0.26); ctx.stroke(); ctx.fillStyle = 'rgba(12,14,24,.3)'; ctx.beginPath(); ctx.ellipse(x + w * 0.5, y + h * 0.78, w * 0.28, h * 0.1, 0.2, 0, TAU); ctx.fill(); }
    }
    if (flash > 0.05) { ctx.fillStyle = 'rgba(255,255,255,' + (0.5 * flash).toFixed(2) + ')'; rr(ctx, x, y, w, h, 3); ctx.fill(); }
  }

  /* ── MINI: 얇은 립 범퍼 · 도어 스트립 · 소형 리어 가드 ── */
  function armPartFrontMini(ctx, g, lv, dmg, hit) {
    var A = g.A, nx = A.noseX, nt = A.noseTop, nb = Math.min(A.noseBot, g.by + 1);
    var tone = lv >= 5 ? 'dark' : 'std';
    var h = nb - nt;
    var lip = [[nx - 9, nt + 2.5], [nx - 3, nt - 0.5], [nx + 4, nt + 2.5], [nx + 4, nb - 2], [nx - 2, nb + 1], [nx - 10, nb - 3]];
    armQuad(ctx, lip, tone, 2.1);
    ctx.save(); ctx.strokeStyle = 'rgba(10,14,24,.55)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(nx - 3, nt + 3); ctx.lineTo(nx - 3, nb - 2); ctx.moveTo(nx + 1, nt + 3); ctx.lineTo(nx + 1, nb - 2.4); ctx.stroke(); ctx.restore();
    armRivets(ctx, nx - 5.5, nx - 5.5, nt + 5, 1, 1.5); armRivets(ctx, nx - 5.5, nx - 5.5, nb - 5, 1, 1.5);
    var nT = lv >= 5 ? 3 : 2, sl = 3 + lv * 0.9;
    for (var i = 0; i < nT; i++) { var yy = nt + 5 + (h - 8) * (i / Math.max(1, nT - 1)); armSpike(ctx, nx + 4, yy, sl, 2.8, 1); }
    if (lv >= 4) {
      armPlate(ctx, nx + 2, nt + 3, 4.2, h - 4, 1.5, 'dark', 1.6);
      armHazard(ctx, nx + 3, nb - 7.5, 3.2, 5, '#e8b62a', '#151a26');
    }
    armWearMarks(ctx, nx - 6, nt + 2, 9, h, dmg);
    armHitFlash(ctx, nx - 6, nt, 12, h + 2, hit);
  }
  function armPartSideMini(ctx, g, lv, dmg, hit) {
    var A = g.A, y = A.sillY + 1, h = 6.4 + (lv >= 4 ? 1 : 0);
    var x0 = Math.max(g.w0 - g.R * 0.35, g.xr + 4), x1 = Math.min(g.w1 + g.R * 0.35, g.xf - 4);
    var tone = lv >= 5 ? 'dark' : 'std';
    armPlate(ctx, x0, y, x1 - x0, h, 3, tone, 1.9);
    armRivets(ctx, x0 + 6, x1 - 6, y + h - 2.4, Math.max(4, Math.round((x1 - x0) / 18)), 1.3);
    if (lv >= 3) {
      armPlate(ctx, -g.L * 0.36, y - 4.5, 22, h + 4.5, 2.4, 'std', 1.9);
      armPlate(ctx, 6, y - 4.5, 26, h + 4.5, 2.4, 'std', 1.9);
      armRivets(ctx, -g.L * 0.36 + 4, -g.L * 0.36 + 18, y - 1.6, 2, 1.3);
      armRivets(ctx, 10, 28, y - 1.6, 2, 1.3);
    }
    if (lv >= 4) {
      armSlats(ctx, x0 + 12, x1 - 12, y - 2.6, y + 1.4, 5, tone, 3);
    }
    if (lv >= 5) {
      armEraRow(ctx, x0 + 8, y - 9.4, x1 - 24, Math.max(2, Math.round((x1 - x0) / 22)), 15, 6, 'olive');
      armHazard(ctx, x0, y + 0.6, 12, 5, '#e8b62a', '#151a26');
      armHazard(ctx, x1 - 12, y + 0.6, 12, 5, '#e8b62a', '#151a26');
    }
    armWearMarks(ctx, (x0 + x1) / 2 - 14, y, 28, h, dmg);
    armHitFlash(ctx, x0 + 4, y, x1 - x0 - 8, h, hit);
  }
  function armPartRearMini(ctx, g, lv, dmg, hit) {
    var A = g.A, tx = A.tailX, tt = A.tailTop, by = g.by;
    var tone = lv >= 5 ? 'dark' : 'std';
    var top = Math.max(tt + 6, by - 22), bot = by + 1;
    var rp = [[tx + 3, top], [tx - 4, top + 3], [tx - 4, bot - 3], [tx + 2, bot], [tx + 7, bot - 2], [tx + 5, top + 2]];
    armQuad(ctx, rp, tone, 2);
    armRivets(ctx, tx - 1, tx - 1, top + 7, 1, 1.4); armRivets(ctx, tx - 1, tx - 1, bot - 7, 1, 1.4);
    var nSp = lv >= 4 ? 2 : 1, rsl = 5 + lv * 1.0;
    for (var i = 0; i < nSp; i++) armSpike(ctx, tx - 4, top + 7 + (bot - top - 14) * (nSp === 1 ? 0.5 : i / (nSp - 1)), rsl, 3, -1);
    if (lv >= 4) armPlate(ctx, tx - 3, bot - 8, 3.4, 5.4, 1.2, 'dark', 1.4);
    armWearMarks(ctx, tx - 4, top + 2, 9, bot - top - 2, dmg);
    armHitFlash(ctx, tx - 4, top, 12, bot - top, hit);
  }

  /* ── SPORT: 슬림 프론트 스플리터 · 로우 에어로 스커트 · 리어 디퓨저 ── */
  function armPartFrontSport(ctx, g, lv, dmg, hit) {
    var A = g.A, nx = A.noseX, by = g.by;
    var tone = 'dark';
    var y0 = by - 6.5, y1 = by + 4.2;
    /* 낮은 웨지 스플리터 */
    var sp = [[nx - 14, y0], [nx + 7, y0 + 1.6], [nx + 14, y1 - 1.4], [nx - 14, y1]];
    armQuad(ctx, sp, tone, 1.9);
    ctx.save(); ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(nx - 10, y0 + 1, 20, 1.6); ctx.restore();
    /* 스트럿 2개 */
    armTube(ctx, [[nx - 6, y0], [nx - 8, y0 - 5]], 2.4, tone);
    armTube(ctx, [[nx + 2, y0 + 0.5], [nx + 3, y0 - 4.4]], 2.4, tone);
    if (lv >= 3) {
      /* 카나드 (작은 측면 핀) */
      armQuad(ctx, [[nx - 6, y0 - 1], [nx + 5, y0 - 4.6], [nx + 6, y0 - 1.6], [nx - 4, y0 + 1]], tone, 1.6);
      armQuad(ctx, [[nx - 12, y0 + 1.6], [nx + 1, y0 - 1.2], [nx + 2, y0 + 1.8], [nx - 10, y0 + 3.8]], tone, 1.6);
    }
    if (lv >= 4) {
      /* 두꺼운 이층 립 + 옐로 엣지 */
      armQuad(ctx, [[nx - 12, y1 - 1], [nx + 12, y1 - 1.6], [nx + 15, y1 + 1.6], [nx - 12, y1 + 2.4]], 'dark', 1.9);
      ctx.save(); ctx.fillStyle = '#e8b62a'; ctx.fillRect(nx - 6, y1 + 0.2, 14, 1.6); ctx.restore();
    }
    if (lv >= 5) {
      for (var i = 0; i < 3; i++) armSpike(ctx, nx + 12, y1 - 1.4 + i * 1.8, 4.4, 1.8, 1);
    }
    armWearMarks(ctx, nx - 10, y0, 22, y1 - y0, dmg);
    armHitFlash(ctx, nx - 12, y0 - 1, 26, y1 - y0 + 3, hit);
  }
  function armPartSideSport(ctx, g, lv, dmg, hit) {
    var by = g.by, L = g.L;
    var x0 = -L * 0.66, x1 = L * 0.66;
    var h = lv >= 4 ? 10 : 8.6, y = by - 7.5;
    var tone = 'dark';
    /* 로커 스커트 */
    armQuad(ctx, [[x0, y + 1.5], [x1, y + 1.5], [x1 - 5, y + h + 1], [x0 - 3, y + h + 1]], tone, 1.9);
    if (lv >= 3) {
      /* 앤드 핀 */
      armQuad(ctx, [[x0, y + 1.5], [x0 - 5, y - 3.4], [x0 - 4, y + h + 1], [x0 - 3, y + h + 1]], tone, 1.7);
      armQuad(ctx, [[x1, y + 1.5], [x1 + 5, y - 3.4], [x1 + 2, y + h + 1], [x1 - 5, y + h + 1]], tone, 1.7);
    }
    if (lv >= 4) {
      /* 스커트 벤트 슬랫 */
      armSlats(ctx, x0 + 26, x1 - 26, y + 3.2, y + h - 1.4, 5, 'std', 3.4);
    }
    if (lv >= 5) {
      armEraRow(ctx, x0 + 14, y - 5.2, x1 - 26, Math.max(3, Math.round((x1 - x0) / 34)), 15, 5.2, 'olive');
      armHazard(ctx, x0 - 2, y + h - 3.6, 13, 4, '#e8b62a', '#151a26');
    }
    armWearMarks(ctx, -16, y, 32, h, dmg);
    armHitFlash(ctx, x0, y, x1 - x0, h + 2, hit);
  }
  function armPartRearSport(ctx, g, lv, dmg, hit) {
    var A = g.A, tx = A.tailX, by = g.by;
    var tone = 'dark';
    var y0 = by - 5.5, y1 = by + 4.2;
    /* 디퓨저 본체 */
    var dp = [[tx + 2, y0], [tx + 16, y0 + 1], [tx + 12, y1], [tx - 5, y1 - 0.4]];
    armQuad(ctx, dp, tone, 1.9);
    /* 디퓨저 핀 */
    var nFin = lv >= 4 ? 4 : 3;
    for (var i = 0; i < nFin; i++) {
      var fx = tx + 1 + (11 * i / (nFin - 1));
      armQuad(ctx, [[fx, y0 + 1.6], [fx + 2.4, y0 + 1.6], [fx + 1.2, y1 - 0.4], [fx - 1.6, y1 - 0.4]], 'std', 1.4);
    }
    if (lv >= 3) armPlate(ctx, tx + 4, y0 - 3.8, 12, 3.6, 1.6, tone, 1.6);
    if (lv >= 4) {
      armQuad(ctx, [[tx + 4, y0 - 4], [tx - 3, y0 - 8.4], [tx - 2, y0 - 2], [tx + 4, y0 - 2]], tone, 1.6);
    }
    if (lv >= 5) {
      for (var k = 0; k < 2; k++) armSpike(ctx, tx - 4, y0 + 2 + k * 4, 4.4, 1.8, -1);
    }
    armWearMarks(ctx, tx - 2, y0, 16, y1 - y0, dmg);
    armHitFlash(ctx, tx - 2, y0, 20, y1 - y0 + 2, hit);
  }

  /* ── OFFROAD: 불바 · 록 슬라이더 · 리어 튜브 바 ── */
  function armPartFrontOffroad(ctx, g, lv, dmg, hit) {
    var A = g.A, nx = A.noseX, by = g.by;
    var top = A.hoodY - 2, bot = by + 6;
    var tone = lv >= 4 ? 'olive' : 'std';
    var bx = nx + (lv >= 4 ? 11 : 9);
    /* A자 불바 튜브 */
    armTube(ctx, [[nx - 3, top + 3], [bx, top + 1], [bx, bot - 2], [nx - 2, bot - 1]], 4.6, tone);
    armTube(ctx, [[nx - 2, (top + bot) / 2], [bx, (top + bot) / 2]], 3.8, tone);
    armTube(ctx, [[nx - 4, top + 6], [bx - 1, top + 4]], 3.2, tone);
    /* 하단 스키드 플레이트 */
    if (lv >= 2) armQuad(ctx, [[nx - 6, bot - 5], [bx + 1, bot - 5], [bx + 3, bot + 1], [nx - 10, bot + 1.4]], 'dark', 1.9);
    /* 스파이크 (Lv.3+) */
    if (lv >= 3) {
      var nS = lv >= 5 ? 3 : 2, sl = 4 + lv * 0.8;
      for (var i = 0; i < nS; i++) armSpike(ctx, bx, top + 7 + ((bot - top - 16) * i / Math.max(1, nS - 1)), sl, 2.8, 1);
    }
    if (lv >= 4) {
      armPlate(ctx, bx - 1, top + 3, 3.6, (bot - top) - 8, 1.6, 'dark', 1.6);
      armHazard(ctx, bx - 0.8, bot - 9.5, 3.2, 4.6, '#e8b62a', '#151a26');
    }
    if (lv >= 5) {
      /* 윈치 블록 + 대형 램 */
      armPlate(ctx, nx - 2, (top + bot) / 2 - 4, 9, 8, 2, 'dark', 1.7);
      armQuad(ctx, [[bx + 1, top + 4], [bx + 7, top + 6], [bx + 7, bot - 6], [bx + 1, bot - 4]], 'olive', 1.8);
    }
    armWearMarks(ctx, bx - 4, top, 12, bot - top, dmg);
    armHitFlash(ctx, bx - 4, top, 16, bot - top, hit);
  }
  function armPartSideOffroad(ctx, g, lv, dmg, hit) {
    var A = g.A, by = g.by, L = g.L;
    var tone = lv >= 4 ? 'olive' : 'std';
    var x0 = Math.max(g.w0 - g.R * 0.55, g.xr + 6), x1 = Math.min(g.w1 + g.R * 0.55, g.xf - 6);
    var yy = by - 2.4;
    /* 록 슬라이더 튜브 + 스텝 */
    armTube(ctx, [[x0, yy + 2], [x0 + 6, yy], [x1 - 6, yy], [x1, yy + 2]], 4.4, tone);
    armTube(ctx, [[x0 + 4, yy], [x0 + 10, yy - 5]], 3, tone);
    armTube(ctx, [[x1 - 4, yy], [x1 - 10, yy - 5]], 3, tone);
    if (lv >= 2) {
      armPlate(ctx, -L * 0.30, yy - 1.4, L * 0.34, 4.2, 1.6, 'std', 1.6);
      armPlate(ctx, 4, yy - 1.4, L * 0.26, 4.2, 1.6, 'std', 1.6);
    }
    if (lv >= 3) {
      /* 로어 사이드 가드 패널 (바퀴 사이 구간) */
      var px0 = -L * 0.52, px1 = L * 0.48, ph = 10;
      armPlate(ctx, px0, yy - 6.5, px1 - px0, ph, 2.2, tone, 1.9);
      armRivets(ctx, px0 + 4, px1 - 4, yy - 3.6, Math.max(3, Math.round((px1 - px0) / 20)), 1.3);
    }
    if (lv >= 4) {
      armSlats(ctx, -L * 0.44, L * 0.40, yy - 7.4, yy - 4, 5, 'std', 3);
    }
    if (lv >= 5) {
      armEraRow(ctx, -L * 0.46, yy - 14, L * 0.34, 3, 15, 5.8, 'olive');
      armHazard(ctx, x0, yy + 0.2, 12, 4.4, '#e8b62a', '#151a26');
    }
    armWearMarks(ctx, -14, yy - 6, 28, 12, dmg);
    armHitFlash(ctx, x0, yy - 6, x1 - x0, 14, hit);
  }
  function armPartRearOffroad(ctx, g, lv, dmg, hit) {
    var A = g.A, tx = A.tailX, by = g.by;
    var tone = lv >= 4 ? 'olive' : 'std';
    var top = by - 20, bot = by + 6;
    var rx = tx - 8;
    /* 리어 튜브 바 */
    armTube(ctx, [[tx + 4, top + 2], [rx, top], [rx, bot - 3], [tx + 3, bot - 1]], 4.4, tone);
    armTube(ctx, [[rx, (top + bot) / 2], [tx + 2, (top + bot) / 2 + 1]], 3.6, tone);
    if (lv >= 2) armQuad(ctx, [[tx + 2, top + 6], [rx + 1, top + 6], [rx + 1, bot - 5], [tx + 1, bot - 4]], 'dark', 1.9);
    if (lv >= 3) {
      var nS = lv >= 5 ? 3 : 2, sl = 5 + lv * 0.9;
      for (var i = 0; i < nS; i++) armSpike(ctx, rx, top + 6 + ((bot - top - 14) * i / Math.max(1, nS - 1)), sl, 2.9, -1);
    }
    if (lv >= 4) {
      armPlate(ctx, rx - 0.4, top + 4, 3.4, (bot - top) - 10, 1.5, 'dark', 1.6);
      armHazard(ctx, rx, bot - 10, 3, 4.6, '#e8b62a', '#151a26');
    }
    if (lv >= 5) armPlate(ctx, rx - 3, (top + bot) / 2 - 5, 8, 10, 2, 'olive', 1.8);
    armWearMarks(ctx, rx - 2, top + 2, 12, bot - top, dmg);
    armHitFlash(ctx, rx - 4, top, 16, bot - top, hit);
  }

  /* ── HEAVY: 도저형 푸시 가드 · 공업용 사이드 빔/슬랫 · 리어 언더라이드 빔 ── */
  function armPartFrontHeavy(ctx, g, lv, dmg, hit) {
    var A = g.A, nx = A.noseX, by = g.by;
    var top = A.hoodY - (lv >= 4 ? 6 : 3), bot = by + (lv >= 4 ? 9 : 7);
    var tone = lv >= 5 ? 'dark' : 'std';
    var gap = lv >= 3 ? 4 : 2;
    var bx0 = nx - 2, bx1 = nx + 8 + lv * (lv >= 4 ? 1.6 : 0.9);
    /* 수직 가드 빔 2개 + 가로 빔 */
    armPlate(ctx, bx0, top, 6.4, bot - top, 2, tone, 2);
    armPlate(ctx, bx0 + 6 + gap, top + 2, 6.4, bot - top - 2, 2, tone, 2);
    armPlate(ctx, bx0 - 1, top + (bot - top) * 0.18, bx1 - bx0 + 1, 6, 1.8, tone, 2);
    armPlate(ctx, bx0 - 1, bot - 13, bx1 - bx0 + 1, 6, 1.8, tone, 2);
    armRivets(ctx, bx0 + 3.2, bx0 + 3.2, top + 9, 2, 1.6);
    armRivets(ctx, bx0 + 6 + gap + 3.2, bx0 + 6 + gap + 3.2, top + 10, 2, 1.6);
    if (lv >= 3) {
      /* 푸시 플레이트(도저 블레이드) */
      var pl = [[bx0 - 3, top + 5], [bx1 + 4, top + 1], [bx1 + 6, bot - 3], [bx0 - 3, bot]];
      armQuad(ctx, pl, tone, 2);
      armHazard(ctx, bx1 - 2, top + 6, 5.4, bot - top - 12, '#e8b62a', '#151a26');
    }
    if (lv >= 4) {
      /* 대형 도저 쐐기 램 */
      var wedge = [[nx - 6, bot - 22], [bx1 + 10, bot - 20], [bx1 + 14, bot - 3], [nx - 4, bot + 2]];
      armQuad(ctx, wedge, 'dark', 2.2);
      ctx.save(); ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(nx + 2, bot - 20, bx1 - nx + 2, 2.2); ctx.restore();
      for (var i = 0; i < 4; i++) armSpike(ctx, bx1 + 12, bot - 18 + i * 4.6, 5 + lv * 0.6, 2.6, 1);
      armHazard(ctx, bx1 - 4, bot - 18, 5, 14, '#e8b62a', '#151a26');
    }
    if (lv >= 5) {
      armPlate(ctx, bx0 - 2, top - 2, 14, 5, 2, 'olive', 1.8);
      for (var k = 0; k < 3; k++) armSpike(ctx, bx0 - 2, top + 3 + k * 5, 6, 2.6, -1);
    }
    armWearMarks(ctx, bx0, top + 2, 12, bot - top - 4, dmg);
    armHitFlash(ctx, bx0 - 2, top, bx1 - bx0 + 8, bot - top, hit);
  }
  function armPartSideHeavy(ctx, g, lv, dmg, hit) {
    var A = g.A, by = g.by, L = g.L;
    var tone = lv >= 5 ? 'dark' : 'std';
    var x0 = A.cargoX0 + 2, x1 = A.cargoX1 - 2;
    var y = by - 7.6, h = lv >= 4 ? 12 : 10;
    /* 화물칸 하단 I빔 레일 */
    armPlate(ctx, x0, y, x1 - x0, h, 2, tone, 2.1);
    armRivets(ctx, x0 + 6, x1 - 6, y + h * 0.5, Math.max(4, Math.round((x1 - x0) / 24)), 1.7);
    /* 캡 도어 가드 */
    var cx0 = x1 + 2, cx1 = Math.min(g.xf - 12, Math.max(A.roofX0 + 4, g.xf - 44));
    if (cx1 - cx0 > 12) armPlate(ctx, cx0, y - 2, cx1 - cx0, h + 2, 2, tone, 2);
    if (lv >= 2) {
      /* 세로 슬랫 (화물칸) */
      var topY = A.cargoTop + 8;
      armSlats(ctx, x0 + 16, x1 - 16, topY, y - 2, clamp(Math.round((x1 - x0) / 26), 3, 7), tone, 4);
    }
    if (lv >= 3) {
      armPlate(ctx, x0 + 2, y - 4.6, (x1 - x0) - 4, 5, 1.8, tone, 1.9);
      armRivets(ctx, x0 + 8, x1 - 8, y - 2.2, Math.max(4, Math.round((x1 - x0) / 26)), 1.5);
      armRivets(ctx, x0 + 8, x1 - 8, y + h - 2.2, Math.max(4, Math.round((x1 - x0) / 26)), 1.5);
    }
    if (lv >= 4) {
      armSlats(ctx, x0 + 20, x1 - 20, y + 2.4, y + h - 2.2, 6, 'dark', 3.2);
      armHazard(ctx, x0 + 2, y + h * 0.24, 24, h * 0.52, '#e8b62a', '#151a26');
      armHazard(ctx, x1 - 26, y + h * 0.24, 24, h * 0.52, '#e8b62a', '#151a26');
    }
    if (lv >= 5) {
      armEraRow(ctx, x0 + 14, y - 11.2, x1 - 30, clamp(Math.round((x1 - x0) / 48), 3, 5), 18, 6.2, 'olive');
      armPlate(ctx, cx0 + 2, y - 10, cx1 - cx0 - 4, 7, 2, 'olive', 1.8);
    }
    armWearMarks(ctx, x0 + 14, y, 30, h, dmg);
    armHitFlash(ctx, x0, y, x1 - x0, h, hit);
  }
  function armPartRearHeavy(ctx, g, lv, dmg, hit) {
    var A = g.A, tx = A.tailX, by = g.by;
    var tone = lv >= 5 ? 'dark' : 'std';
    var top = by - (lv >= 4 ? 26 : 20), bot = by + (lv >= 4 ? 11 : 8);
    /* 리어 언더라이드 가드 빔 */
    armPlate(ctx, tx - 6, bot - 12, 14, 12, 2, tone, 2.1);
    armPlate(ctx, tx - 6, top + 8, 12, 5, 1.8, tone, 2);
    armTube(ctx, [[tx - 1, top + 10], [tx - 1, bot - 8]], 4, tone);
    armRivets(ctx, tx - 1, tx - 1, top + 16, 3, 1.7);
    armHazard(ctx, tx - 4, bot - 13, 10, 5, '#e8b62a', '#151a26');
    if (lv >= 2) armPlate(ctx, tx - 4, top + 16, 9, (bot - 10) - (top + 16), 2, tone, 1.9);
    if (lv >= 3) {
      var nS = lv >= 5 ? 3 : 2, sl = 5 + lv * 0.8;
      for (var i = 0; i < nS; i++) armSpike(ctx, tx - 6, top + 10 + ((bot - 14 - top - 10) * i / Math.max(1, nS - 1)), sl, 2.8, -1);
    }
    if (lv >= 4) {
      armPlate(ctx, tx - 9, top, 6, (bot - top) * 0.62, 2, 'dark', 1.9);
    }
    if (lv >= 5) armPlate(ctx, tx - 8, top - 4, 8, 8, 2, 'olive', 1.8);
    armWearMarks(ctx, tx - 6, top + 4, 12, bot - top - 4, dmg);
    armHitFlash(ctx, tx - 8, top, 18, bot - top, hit);
  }

  /* ── MIL: 경사 전면 장갑 · 헤비 사이드 스커트 · 경사 후면 장갑 ── */
  function armPartFrontMil(ctx, g, lv, dmg, hit) {
    var A = g.A, nx = A.noseX, by = g.by, nt = A.noseTop, nb = A.noseBot;
    var tone = lv >= 5 ? 'dark' : 'olive';
    var top = nt - (lv >= 4 ? 14 : 8), bot = Math.min(nb + 2, by + 1);
    var x0 = nx - 56, x1 = nx + 2;
    /* 경사 글라시스 장갑판 */
    var gl = [[x0, top + 2], [nx - 16, top], [x1, top + 8], [x1, bot], [nx - 34, bot + 0.6], [x0 - 4, top + 8]];
    armQuad(ctx, gl, tone, 2.3);
    armRivets(ctx, x0 + 6, nx - 22, top + 8, 4, 1.7);
    armRivets(ctx, nx - 26, nx - 2, bot - 6, 4, 1.7);
    ctx.save(); ctx.strokeStyle = 'rgba(8,12,22,.5)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(nx - 26, top + 4); ctx.lineTo(nx - 30, bot); ctx.stroke(); ctx.restore();
    if (lv >= 3) {
      /* V자 와이어 커터 / 램 프라우 */
      armQuad(ctx, [[x1 - 2, top + 6], [x1 + 6, top + 12], [x1 + 8, bot - 2], [x1 - 1, bot]], 'dark', 2.1);
      armSpike(ctx, x1 + 7, (top + bot) / 2 + 2, 6 + lv * 0.8, 3.4, 1);
    }
    if (lv >= 4) {
      armQuad(ctx, [[nx - 4, top - 2], [x1 + 10, top + 6], [x1 + 12, top + 15], [nx - 4, top + 7]], 'dark', 2);
      for (var i = 0; i < 3; i++) armSpike(ctx, x1 + 10, top + 8 + i * 4.6, 5 + lv * 0.8, 2.6, 1);
      armHazard(ctx, x1 - 1, top + 13, 4.6, bot - top - 15, '#e8b62a', '#151a26');
    }
    if (lv >= 5) {
      armPlate(ctx, nx - 34, top - 8, 24, 7, 2, 'olive', 1.9);
      armEraRow(ctx, nx - 30, top - 1, nx - 8, 2, 14, 5.6, 'olive');
    }
    armWearMarks(ctx, nx - 26, top + 4, 22, bot - top - 4, dmg);
    armHitFlash(ctx, nx - 20, top, 30, bot - top + 2, hit);
  }
  function armPartSideMil(ctx, g, lv, dmg, hit) {
    var A = g.A, by = g.by, L = g.L;
    var tone = lv >= 5 ? 'dark' : 'olive';
    var isTrack = (A.skirt === 'track');
    var x0, x1, y, h;
    if (isTrack) {
      x0 = g.xr + (g.s === 'supertank' ? 18 : 14); x1 = g.xf - (g.s === 'supertank' ? 20 : 14);
      y = A.roofY + (g.s === 'supertank' ? 10 : 8) + 12; h = lv >= 3 ? 20 : 18;
      y = Math.max(y, -10); /* 궤도 상단을 덮는 스커트 */
    } else {
      x0 = Math.max(g.w0 - g.R - 3, g.xr + 6); x1 = Math.min(g.w1 + g.R + 3, g.xf - 6);
      y = g.wTop - 5; h = lv >= 3 ? 20 : 18;
    }
    /* 두꺼운 사이드 스커트 (경사 앤드) */
    armQuad(ctx, [[x0 + 4, y], [x1 - 4, y], [x1, y + 5], [x1 - 3, y + h], [x0 + 3, y + h], [x0, y + 5]], tone, 2.3);
    armRivets(ctx, x0 + 12, x1 - 12, y + 5.5, Math.max(4, Math.round((x1 - x0) / 26)), 1.8);
    armRivets(ctx, x0 + 10, x1 - 10, y + h - 4.5, Math.max(4, Math.round((x1 - x0) / 26)), 1.8);
    ctx.save(); ctx.strokeStyle = 'rgba(8,12,22,.5)'; ctx.lineWidth = 1.8;
    var nSeg = Math.max(2, Math.round((x1 - x0) / 52));
    for (var i = 1; i < nSeg; i++) { var sx = x0 + (x1 - x0) * (i / nSeg); ctx.beginPath(); ctx.moveTo(sx, y + 3); ctx.lineTo(sx, y + h - 2); ctx.stroke(); }
    ctx.restore();
    if (lv >= 3) {
      /* 경사 보강 스트립 + 상단 슬랫 바 */
      armQuad(ctx, [[x0 + 8, y + h * 0.44], [x1 - 8, y + h * 0.44], [x1 - 10, y + h * 0.44 + 5], [x0 + 10, y + h * 0.44 + 5]], 'std', 1.8);
      var cageY = Math.max(A.roofY + 4, y - 16);
      armTube(ctx, [[x0 + 10, cageY], [x1 - 10, cageY]], 2.8, tone);
      var nBar = clamp(Math.round((x1 - x0) / 30), 4, 9);
      for (var b = 0; b <= nBar; b++) {
        var bx = x0 + 10 + (x1 - x0 - 20) * (b / nBar);
        armTube(ctx, [[bx, cageY], [bx, y + 1]], 2.3, tone);
      }
    }
    if (lv >= 4) {
      armEraRow(ctx, x0 + 16, y - 10.6, x1 - 30, clamp(Math.round((x1 - x0) / 44), 3, 6), 20, 7, 'olive');
      armHazard(ctx, x0 + 6, y + h - 9, 20, 5.4, '#e8b62a', '#151a26');
    }
    if (lv >= 5) {
      armEraRow(ctx, x0 + 18, y + 6.4, x1 - 32, clamp(Math.round((x1 - x0) / 46), 3, 6), 20, 6.6, 'olive');
      armHazard(ctx, x1 - 28, y + 2, 20, 4.2, '#e8b62a', '#151a26');
    }
    armWearMarks(ctx, -14, y + 2, 28, h - 4, dmg);
    armHitFlash(ctx, x0 + 4, y, x1 - x0 - 8, h, hit);
  }
  function armPartRearMil(ctx, g, lv, dmg, hit) {
    var A = g.A, tx = A.tailX, by = g.by;
    var tone = lv >= 5 ? 'dark' : 'olive';
    var top = Math.max(A.roofY + 6, by - 26), bot = Math.min(A.skirt === 'track' ? by + 2 : by + 3, g.by + 2);
    var x0 = tx - 2, x1 = tx + 18;
    var rp = [[x0 + 2, top], [x1, top + 3], [x1 + 3, bot], [x0 + 3, bot], [x0 - 3, bot - 6], [x0 - 1, top + 5]];
    armQuad(ctx, rp, tone, 2.3);
    armRivets(ctx, x0 + 2, x1 - 2, top + 6, 3, 1.7);
    armRivets(ctx, x0 + 4, x1, bot - 5, 3, 1.7);
    if (lv >= 2) armPlate(ctx, x0 - 2, top + 8, 7, bot - top - 14, 2, tone, 1.9);
    if (lv >= 3) {
      var nS = lv >= 5 ? 3 : 2, sl = 5 + lv * 0.9;
      for (var i = 0; i < nS; i++) armSpike(ctx, x0 - 2, top + 9 + ((bot - top - 18) * i / Math.max(1, nS - 1)), sl, 3, -1);
    }
    if (lv >= 4) {
      armEraRow(ctx, x0 + 2, top + 12, x1 - 4, 2, 12, 6, 'olive');
      armHazard(ctx, x0 + 1, bot - 11, 13, 5, '#e8b62a', '#151a26');
    }
    if (lv >= 5) {
      armPlate(ctx, x0 - 5, (top + bot) / 2 - 6, 9, 12, 2, 'dark', 1.9);
    }
    armWearMarks(ctx, x0, top + 4, 14, bot - top - 6, dmg);
    armHitFlash(ctx, x0 - 2, top, 20, bot - top, hit);
  }


  function drawCarBody(ctx, v, paintId, st, t, c) {
    drawCarBodyShape(ctx, v, paintId, st, t, c);
    drawBodyWear(ctx, v, paintId);
  }
  /* ── zr12: 차체 메탈릭 셰이딩 — 상단 림 라이트 · 대각선 하이라이트 스윕 · 하단 그라운드 셰이드 ── */
  function drawCarSheen(ctx, v, paintId, c, t) {
    var by = v.axleY + 5, bt = by - v.bodyH, xr = -v.len / 2, xf = v.len / 2;
    if (v.shape === 'bike' || v.shape === 'scooter' || v.shape === 'moto') return;
    var light = paintIsLight(paintId);
    var sheen = light ? 0.10 : 0.16;
    ctx.save();
    rr(ctx, xr + 3, bt + 1.5, v.len - 6, Math.max(6, v.bodyH - 2), Math.min(9, Math.max(2, v.bodyH * 0.28)));
    ctx.clip();
    var rg = ctx.createLinearGradient(0, bt, 0, bt + v.bodyH * 0.5);
    rg.addColorStop(0, 'rgba(255,244,214,' + (0.30 + sheen).toFixed(2) + ')');
    rg.addColorStop(0.35, 'rgba(255,236,196,0.05)');
    rg.addColorStop(1, 'rgba(255,236,196,0)');
    ctx.fillStyle = rg; ctx.fillRect(xr, bt, v.len, v.bodyH);
    var sp = clamp(Math.abs(c && c.vx ? c.vx : 0) / 600, 0, 1.4);
    var sx0 = xr + ((t * (26 + 60 * sp)) % (v.len + 150)) - 75;
    var sg = ctx.createLinearGradient(sx0, bt, sx0 + 70, by);
    sg.addColorStop(0, 'rgba(255,255,255,0)');
    sg.addColorStop(0.5, 'rgba(255,255,255,' + sheen.toFixed(2) + ')');
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg;
    ctx.beginPath(); ctx.moveTo(sx0, by + 2); ctx.lineTo(sx0 + 42, bt - 2); ctx.lineTo(sx0 + 76, bt - 2); ctx.lineTo(sx0 + 34, by + 2); ctx.closePath(); ctx.fill();
    ctx.restore();
    var dg = ctx.createLinearGradient(0, by - v.bodyH * 0.35, 0, by + 2);
    dg.addColorStop(0, 'rgba(8,6,16,0)'); dg.addColorStop(1, 'rgba(8,6,16,.30)');
    ctx.save(); rr(ctx, xr + 4, by - v.bodyH * 0.4, v.len - 8, v.bodyH * 0.4 + 2, 4); ctx.clip();
    ctx.fillStyle = dg; ctx.fillRect(xr, by - v.bodyH * 0.4, v.len, v.bodyH * 0.4 + 4);
    ctx.restore();
  }
  function drawCarBodyShape(ctx, v, paintId, st, t, c) {
    var by = v.axleY + 5, bt = by - v.bodyH, xr = -v.len / 2, xf = v.len / 2, R = v.wheelR;
    var pt = PAINTS[paintId] || PAINTS.red;
    var wc0 = [v.axleY + v.restExt - clamp(c.comp[0], 0, 16), v.axleY + v.restExt - clamp(c.comp[1], 0, 16)];
    var w0x = -v.wb / 2, w1x = v.wb / 2;
    var s = v.shape;

    if (s === 'bike') {
      var c0b = wc0[0], c1b = wc0[1];
      var crank = [0, c0b], seatTop = [-8, -8], headTop = [17, -12];
      function fr(x1, y1, x2, y2, col, lw) { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
      fr(w0x, c0b, crank[0], crank[1], '#0c101c', 5.6);
      fr(w0x, c0b, seatTop[0], seatTop[1], '#0c101c', 5.6);
      fr(crank[0], crank[1], seatTop[0], seatTop[1], '#0c101c', 5.6);
      fr(seatTop[0], seatTop[1], headTop[0], headTop[1], '#0c101c', 5.6);
      fr(crank[0], crank[1], headTop[0], headTop[1], '#0c101c', 5.6);
      fr(headTop[0], headTop[1], w1x, c1b, '#0c101c', 5.6);
      fr(w0x, c0b, crank[0], crank[1], pt.main, 3.2);
      fr(w0x, c0b, seatTop[0], seatTop[1], pt.main, 3.2);
      fr(crank[0], crank[1], seatTop[0], seatTop[1], pt.main, 3.2);
      fr(seatTop[0], seatTop[1], headTop[0], headTop[1], pt.main, 3.2);
      fr(crank[0], crank[1], headTop[0], headTop[1], pt.main, 3.2);
      fr(headTop[0], headTop[1], w1x, c1b, pt.light, 3.2);
      fr(headTop[0], headTop[1], 14, -24, '#3a4054', 3.4);
      fr(8, -27, 24, -25, '#2a2e3d', 4);
      ctx.fillStyle = '#1b2030'; rr(ctx, 8, -30, 8, 5, 2); ctx.fill(); rr(ctx, 20, -28, 8, 5, 2); ctx.fill();
      ctx.fillStyle = '#161a26'; rr(ctx, -20, -13, 20, 6, 3); ctx.fill();
      ctx.fillStyle = '#9aa6bd'; ctx.beginPath(); ctx.arc(crank[0], crank[1], 6, 0, TAU); ctx.fill(); ctx.strokeStyle = '#2a3145'; ctx.lineWidth = 1.6; ctx.stroke();
      fr(crank[0], crank[1], crank[0] + 6, crank[1] + 7, '#3a4054', 2.6);
      ctx.fillStyle = '#1b2030'; rr(ctx, crank[0] + 2, crank[1] + 7, 9, 3.4, 1.5); ctx.fill();
      ctx.strokeStyle = 'rgba(170,180,200,.55)'; ctx.lineWidth = 1.4; ctx.setLineDash([3, 2]);
      ctx.beginPath(); ctx.moveTo(crank[0], crank[1] + 5); ctx.lineTo(w0x, c0b + 5); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = '#8f99ad'; ctx.lineWidth = 2; ctx.strokeRect(22, -14, 12, 9);
      ctx.fillStyle = '#ffe9a0'; ctx.beginPath(); ctx.arc(27, -5, 3.6, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ff4d5d'; ctx.beginPath(); ctx.arc(-33, -1, 3, 0, TAU); ctx.fill();
      return;
    }

    if (s === 'scooter') {
      var c0s = wc0[0], c1s = wc0[1];
      fillPaint(ctx, paintId, function (g) {
        g.moveTo(-44, c0s - 4); g.quadraticCurveTo(-44, -10, -36, -12); g.lineTo(-14, -12);
        g.lineTo(-8, 4); g.lineTo(8, 4); g.lineTo(10, -5); g.lineTo(28, -8);
        g.lineTo(40, -2); g.lineTo(42, c1s - 4); g.lineTo(34, c1s - 2);
        g.lineTo(30, 6); g.lineTo(6, 8); g.lineTo(-2, c0s - 6); g.closePath();
      }, -44, -14, 42, c0s + 4);
      ctx.fillStyle = '#20263a'; rr(ctx, 2, 4, 30, 5, 2); ctx.fill();
      fillPaint(ctx, paintId, function (g) {
        g.moveTo(26, -12); g.quadraticCurveTo(40, -16, 42, -4); g.lineTo(40, 12); g.lineTo(30, 12); g.lineTo(28, -2); g.closePath();
      }, 26, -16, 42, 12);
      ctx.fillStyle = '#161a26'; rr(ctx, -36, -18, 32, 8, 4); ctx.fill();
      ctx.strokeStyle = '#2a2e3d'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(30, -14); ctx.lineTo(26, -26); ctx.lineTo(14, -28); ctx.stroke();
      ctx.fillStyle = '#1b2030'; rr(ctx, 10, -31, 9, 5, 2); ctx.fill();
      ctx.strokeStyle = '#8f99ad'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(28, -26); ctx.lineTo(32, -36); ctx.stroke();
      ctx.fillStyle = '#aab4c8'; ctx.beginPath(); ctx.arc(33, -38, 4, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffe9a0'; ctx.beginPath(); ctx.arc(41, -6, 5.5, 0, TAU); ctx.fill(); ctx.strokeStyle = '#30364a'; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.fillStyle = '#ff4d5d'; rr(ctx, -46, -6, 6, 5, 2); ctx.fill();
      archAt(ctx, w0x, c0s, R); archAt(ctx, w1x, c1s, R);
      return;
    }

    if (s === 'compact') {
      fillPaint(ctx, paintId, function (g) {
        g.moveTo(-62, by); g.lineTo(-64, 2); g.lineTo(-64, -8); g.lineTo(-58, -14); g.lineTo(-44, -30);
        g.quadraticCurveTo(-40, -33, -32, -33); g.lineTo(4, -33); g.quadraticCurveTo(14, -33, 18, -28);
        g.lineTo(34, -12); g.lineTo(54, -8); g.quadraticCurveTo(64, -5, 64, 4); g.lineTo(62, by); g.closePath();
      }, xr, bt - 2, xf, by);
      windowPoly(ctx, [[-52, -13], [-40, -29], [-18, -29], [-18, -13]], '#a8dcf2', '#254366');
      windowPoly(ctx, [[-14, -13], [-14, -29], [2, -29], [26, -13]], '#a8dcf2', '#254366');
      ctx.strokeStyle = 'rgba(8,10,20,.65)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-16, -12); ctx.lineTo(-16, by - 2); ctx.stroke();
      ctx.fillStyle = '#1a1f2e'; rr(ctx, -8, -5, 8, 3, 1.5); ctx.fill(); rr(ctx, 16, -5, 8, 3, 1.5); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-58, 6); ctx.lineTo(58, 6); ctx.stroke();
      ctx.fillStyle = '#fff3b0'; rr(ctx, 54, -4, 9, 5, 2); ctx.fill();
      ctx.fillStyle = '#ff4455'; rr(ctx, -64, -4, 7, 6, 2); ctx.fill();
      ctx.fillStyle = '#8f99ad'; rr(ctx, 60, 8, 6, 6, 2); ctx.fill(); rr(ctx, -67, 8, 6, 6, 2); ctx.fill();
      ctx.strokeStyle = '#3a4054'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-30, -33); ctx.lineTo(-34, -48); ctx.stroke();
      archAt(ctx, w0x, wc0[0], R); archAt(ctx, w1x, wc0[1], R);
      return;
    }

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
      /* 사람(라이더) 없이 운송수단(오토바이)만 깔끔하게 그린다 */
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

    if (s === 'buggy') {
      /* 사막 버기: 롤 케이지 + 노출 엔진 + 큰 바퀴 */
      fillPaint(ctx, paintId, function (g) {
        g.moveTo(-62, by); g.lineTo(-66, 2); g.lineTo(-58, -8); g.lineTo(-20, -12); g.lineTo(8, -14);
        g.lineTo(26, -8); g.lineTo(58, -6); g.lineTo(68, 0); g.lineTo(66, by); g.closePath();
      }, xr, bt - 2, xf, by);
      ctx.strokeStyle = '#1b2132'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(-30, -10); ctx.lineTo(-22, -44); ctx.lineTo(10, -46); ctx.lineTo(24, -12); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-22, -44); ctx.lineTo(-4, -12); ctx.stroke();
      ctx.strokeStyle = '#c9d2e0'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-29, -12); ctx.lineTo(-22, -42); ctx.lineTo(9, -44); ctx.stroke();
      windowPoly(ctx, [[6, -40], [22, -38], [26, -14], [4, -14]], '#a8dcf2', '#254366');
      ctx.fillStyle = '#2b3242'; rr(ctx, -56, -22, 28, 16, 4); ctx.fill(); ctx.strokeStyle = '#0b0d16'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.fillStyle = '#8f99ad'; ctx.fillRect(-52, -26, 5, 6); ctx.fillRect(-44, -26, 5, 6); ctx.fillRect(-36, -26, 5, 6);
      ctx.fillStyle = '#c23434'; rr(ctx, -62, -16, 8, 10, 2); ctx.fill();
      ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(60, -2, 4.5, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ff4455'; rr(ctx, -68, -2, 5, 6, 2); ctx.fill();
      ctx.fillStyle = '#15161f'; ctx.beginPath(); ctx.arc(-70, -10, 9, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#3a4054'; ctx.lineWidth = 2; ctx.stroke();
      archAt(ctx, w0x, wc0[0], R); archAt(ctx, w1x, wc0[1], R);
      return;
    }

    if (s === 'humvee') {
      /* 군용 험비: 각진 장갑 차체 + 루프 터렛 링 */
      fillPaint(ctx, paintId, function (g) {
        g.moveTo(-84, by); g.lineTo(-86, 2); g.lineTo(-84, -22); g.lineTo(-70, -34); g.lineTo(-24, -38);
        g.lineTo(40, -40); g.lineTo(52, -34); g.lineTo(66, -14); g.lineTo(84, -10); g.lineTo(88, 2); g.lineTo(84, by); g.closePath();
      }, xr, bt - 2, xf, by);
      windowPoly(ctx, [[-62, -24], [-58, -33], [-30, -34], [-30, -24]], '#a8dcf2', '#254366');
      windowPoly(ctx, [[-26, -24], [-26, -34], [8, -35], [8, -24]], '#a8dcf2', '#254366');
      windowPoly(ctx, [[12, -24], [12, -35], [34, -35], [46, -18], [12, -18]], '#a8dcf2', '#254366');
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(4, -40, 14, 4, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-10, -36); ctx.lineTo(-10, by - 4); ctx.moveTo(30, -32); ctx.lineTo(30, by - 4); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.45)'; for (var hv = 0; hv < 8; hv++) { ctx.beginPath(); ctx.arc(-70 + hv * 19, -12, 1.5, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#15161f'; ctx.beginPath(); ctx.arc(-80, -16, 11, 0, TAU); ctx.fill(); ctx.strokeStyle = '#3a4054'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#c23434'; rr(ctx, -92, -6, 10, 16, 2); ctx.fill();
      ctx.strokeStyle = '#8f99ad'; ctx.lineWidth = 3.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(88, 10); ctx.lineTo(94, 10); ctx.lineTo(94, -10); ctx.stroke();
      ctx.fillStyle = '#fff3b0'; rr(ctx, 80, -8, 8, 5, 2); ctx.fill();
      ctx.fillStyle = '#ff4455'; rr(ctx, -86, -4, 6, 7, 2); ctx.fill();
      archAt(ctx, w0x, wc0[0], R); archAt(ctx, w1x, wc0[1], R);
      return;
    }

    if (s === 'schoolbus') {
      /* 스쿨버스: 긴 노란 차체 + 창문 줄 + 경광등 */
      fillPaint(ctx, paintId, function (g) { rr(g, xr, bt, v.len, by - bt, 8); }, xr, bt - 2, xf, by);
      ctx.fillStyle = 'rgba(20,20,28,.85)'; ctx.fillRect(xr + 4, -16, v.len - 8, 5); ctx.fillRect(xr + 4, -8, v.len - 8, 5);
      for (var sbi = 0; sbi < 6; sbi++) { var swx = xr + 16 + sbi * 30; windowPoly(ctx, [[swx, -34], [swx, -17], [swx + 22, -17], [swx + 22, -34]], '#a8dcf2', '#254366'); }
      windowPoly(ctx, [[xf - 22, -34], [xf - 4, -34], [xf - 2, -16], [xf - 22, -16]], '#a8dcf2', '#254366');
      ctx.strokeStyle = 'rgba(8,10,20,.6)'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(xf - 30, -36); ctx.lineTo(xf - 30, by - 2); ctx.moveTo(xr + 18, -36); ctx.lineTo(xr + 18, by - 2); ctx.stroke();
      ctx.fillStyle = '#1b2030'; rr(ctx, xf - 44, bt - 5, 26, 5, 2); ctx.fill();
      ctx.fillStyle = '#ffcf5a'; ctx.beginPath(); ctx.arc(xf - 36, bt - 3, 3.2, 0, TAU); ctx.arc(xf - 26, bt - 3, 3.2, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff3b0'; rr(ctx, xf - 8, -10, 8, 6, 2); ctx.fill();
      ctx.fillStyle = '#ff4455'; rr(ctx, xr, -12, 5, 8, 2); ctx.fill();
      ctx.fillStyle = '#8f99ad'; rr(ctx, xf - 3, by - 4, 8, 7, 2); ctx.fill(); rr(ctx, xr - 5, by - 4, 8, 7, 2); ctx.fill();
      ctx.fillStyle = '#c23434'; ctx.beginPath(); ctx.arc(xr + 26, -30, 5, 0, TAU); ctx.fill();
      archAt(ctx, w0x, wc0[0], R); archAt(ctx, w1x, wc0[1], R);
      return;
    }

    if (s === 'firetruck') {
      /* 소방차: 붉은 차체 + 흰 띠 + 지붕 사다리 + 경광등 */
      fillPaint(ctx, paintId, function (g) { rr(g, xr, bt, v.len, by - bt, 6); }, xr, bt - 2, xf, by);
      ctx.fillStyle = 'rgba(240,246,255,.85)'; ctx.fillRect(xr + 3, -18, v.len - 6, 6);
      ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 2;
      for (var fi2 = 0; fi2 < 4; fi2++) ctx.strokeRect(xr + 12 + fi2 * 34, -34, 28, 22);
      windowPoly(ctx, [[xf - 40, -36], [xf - 12, -36], [xf - 8, -16], [xf - 40, -16]], '#a8dcf2', '#254366');
      ctx.strokeStyle = '#c9d2e0'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(xr + 14, bt - 10); ctx.lineTo(xf - 44, bt - 6); ctx.moveTo(xr + 14, bt - 3); ctx.lineTo(xf - 44, bt + 1); ctx.stroke();
      ctx.lineWidth = 2; for (var li2 = 0; li2 < 9; li2++) { var lx3 = xr + 20 + li2 * 18; ctx.beginPath(); ctx.moveTo(lx3, bt - 10); ctx.lineTo(lx3, bt - 3); ctx.stroke(); }
      ctx.fillStyle = '#1b2030'; rr(ctx, xf - 50, bt - 5, 34, 6, 3); ctx.fill();
      var bl2 = 0.55 + 0.45 * Math.sin(t * 9);
      ctx.fillStyle = 'rgba(255,70,70,' + bl2.toFixed(2) + ')'; ctx.beginPath(); ctx.arc(xf - 42, bt - 2, 4.5, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(120,200,255,' + (1 - bl2).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(xf - 26, bt - 2, 4.5, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff3b0'; rr(ctx, xf - 8, -10, 8, 6, 2); ctx.fill();
      ctx.fillStyle = '#ff4455'; rr(ctx, xr, -14, 5, 8, 2); ctx.fill();
      ctx.fillStyle = '#8f99ad'; rr(ctx, xf - 3, by - 6, 9, 8, 2); ctx.fill(); rr(ctx, xr - 6, by - 6, 9, 8, 2); ctx.fill();
      archAt(ctx, w0x, wc0[0], R); archAt(ctx, w1x, wc0[1], R);
      return;
    }

    if (s === 'miltruck') {
      /* 군용 수송 트럭: 캔버스 짐칸 + 별 엠블럼 */
      fillPaint(ctx, paintId, function (g) { rr(g, xr, bt, 130, by - bt - 2, 10); }, xr, bt - 2, xr + 130, by);
      ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 2;
      for (var mi2 = xr + 16; mi2 < xr + 128; mi2 += 22) { ctx.beginPath(); ctx.moveTo(mi2, bt + 4); ctx.lineTo(mi2, by - 6); ctx.stroke(); }
      ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(xr + 2, bt + 12, 126, 3);
      fillPaint(ctx, paintId, function (g) {
        g.moveTo(8, by); g.lineTo(8, -30); g.lineTo(16, -36); g.lineTo(70, -38); g.lineTo(86, -34); g.lineTo(102, -12); g.lineTo(106, 2); g.lineTo(104, by); g.closePath();
      }, 8, bt, 106, by);
      windowPoly(ctx, [[54, -32], [78, -32], [90, -14], [54, -14]], '#a8dcf2', '#254366');
      windowPoly(ctx, [[20, -30], [48, -31], [48, -14], [20, -14]], '#a8dcf2', '#254366');
      ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(-20, -2, 10, 0, TAU); ctx.fill();
      ctx.fillStyle = pt.dark; ctx.beginPath();
      for (var mv = 0; mv < 10; mv++) { var ra2 = mv % 2 ? 3.8 : 8, an2 = -Math.PI / 2 + mv * Math.PI / 5; if (mv === 0) ctx.moveTo(-20 + Math.cos(an2) * ra2, -2 + Math.sin(an2) * ra2); else ctx.lineTo(-20 + Math.cos(an2) * ra2, -2 + Math.sin(an2) * ra2); }
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff3b0'; rr(ctx, 96, -8, 8, 5, 2); ctx.fill();
      ctx.fillStyle = '#ff4455'; rr(ctx, xr, -8, 5, 7, 2); ctx.fill();
      ctx.fillStyle = '#15161f'; ctx.fillRect(-100, 12, 8, 14); ctx.fillRect(44, 12, 8, 14);
      archAt(ctx, w0x, wc0[0], R); archAt(ctx, w1x, wc0[1], R);
      return;
    }

    if (s === 'mlrs') {
      /* 다연장 미사일 장갑차: 장갑 차체 + 지붕 로켓 발사관 포드 */
      fillPaint(ctx, paintId, function (g) {
        g.moveTo(-106, by); g.lineTo(-108, 4); g.lineTo(-98, -10); g.lineTo(-60, -22); g.lineTo(30, -24);
        g.lineTo(60, -16); g.lineTo(90, -6); g.lineTo(104, 6); g.lineTo(104, 16); g.lineTo(102, by); g.closePath();
      }, xr, bt - 2, xf, by);
      ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 1.8;
      [-60, -10, 40].forEach(function (sx) { ctx.beginPath(); ctx.moveTo(sx, -22); ctx.lineTo(sx + 2, by - 2); ctx.stroke(); });
      ctx.fillStyle = 'rgba(10,12,20,.5)'; rr(ctx, -100, 8, 196, 12, 3); ctx.fill();
      ctx.save(); ctx.translate(-18, -22); ctx.rotate(-0.16);
      ctx.fillStyle = '#3a4254'; rr(ctx, -66, -30, 96, 32, 4); ctx.fill();
      ctx.strokeStyle = '#0c101c'; ctx.lineWidth = 2; ctx.stroke();
      for (var ry2 = 0; ry2 < 2; ry2++) for (var rx2 = 0; rx2 < 4; rx2++) {
        var hx2 = -60 + rx2 * 22, hy2 = -26 + ry2 * 14;
        ctx.fillStyle = '#20263a'; ctx.beginPath(); ctx.ellipse(hx2, hy2, 7, 5.5, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#d8353f'; ctx.beginPath(); ctx.arc(hx2, hy2, 3, 0, TAU); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.fillRect(-64, -29, 92, 3);
      ctx.restore();
      ctx.fillStyle = '#dfe6f2'; rr(ctx, 30, -34, 34, 6, 3); ctx.fill(); ctx.fillStyle = '#d8353f'; ctx.beginPath(); ctx.moveTo(64, -34); ctx.lineTo(72, -31); ctx.lineTo(64, -28); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(92, 0, 4.5, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ff4455'; rr(ctx, -108, 0, 5, 7, 2); ctx.fill();
      archAt(ctx, w0x, wc0[0], R); archAt(ctx, w1x, wc0[1], R);
      return;
    }

    if (s === 'supertank') {
      /* 최종 병기 슈퍼 탱크: 육중한 차체 + 쌍포 포탑 + 후방 로켓 부스터 */
      fillPaint(ctx, paintId, function (g) {
        g.moveTo(-128, 16); g.lineTo(-118, -8); g.lineTo(-70, -24); g.lineTo(40, -26); g.lineTo(80, -16); g.lineTo(116, -2);
        g.lineTo(132, 10); g.lineTo(130, 18); g.lineTo(114, 22); g.lineTo(-118, 22); g.closePath();
      }, xr, -28, xf, 24);
      ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(-70, -23); ctx.lineTo(-66, 21); ctx.moveTo(26, -25); ctx.lineTo(30, 21); ctx.moveTo(84, -15); ctx.lineTo(88, 21); ctx.stroke();
      ctx.fillStyle = 'rgba(8,10,18,.42)'; rr(ctx, -118, 6, 222, 13, 3); ctx.fill();
      fillPaint(ctx, paintId, function (g) {
        g.moveTo(-58, -25); g.lineTo(-50, -44); g.lineTo(-14, -48); g.lineTo(20, -45); g.lineTo(36, -34); g.lineTo(38, -25); g.closePath();
      }, -58, -49, 38, -25);
      ctx.strokeStyle = '#2d3345'; ctx.lineWidth = 8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(34, -37); ctx.lineTo(126, -41); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(30, -29); ctx.lineTo(118, -31); ctx.stroke();
      ctx.fillStyle = '#2d3345'; rr(ctx, 120, -48, 14, 14, 3); ctx.fill();
      ctx.fillStyle = '#c8d2e0'; rr(ctx, -138, -22, 30, 14, 6); ctx.fill(); ctx.strokeStyle = '#0c101c'; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.fillStyle = '#c23434'; rr(ctx, -138, -20, 6, 10, 2); ctx.fill();
      ctx.fillStyle = '#2d3345'; ctx.beginPath(); ctx.moveTo(-138, -20); ctx.lineTo(-148, -24); ctx.lineTo(-138, -16); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(116, 4, 4.5, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ff4455'; ctx.beginPath(); ctx.arc(-122, 4, 3.8, 0, TAU); ctx.fill();
      return;
    }
  }

  /* 공통 아포칼립스 디테일: 하단 음영·리벳·녹슨 자국 (자전거·스쿠터·오토바이는 제외) */
  function drawBodyWear(ctx, v, paintId) {
    var s = v.shape;
    if (s === 'bike' || s === 'scooter' || s === 'moto') return;
    var by = v.axleY + 5, bt = by - v.bodyH, L = v.len / 2;
    ctx.save();
    /* 하단 그라운드 음영 */
    var sh = ctx.createLinearGradient(0, by - 16, 0, by + 2);
    sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.42)');
    ctx.fillStyle = sh; ctx.fillRect(-L * 0.94, by - 16, L * 1.88, 17);
    /* 상단 하이라이트 */
    var hl = ctx.createLinearGradient(0, bt, 0, bt + 9);
    hl.addColorStop(0, 'rgba(255,255,255,.28)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = hl; ctx.fillRect(-L * 0.9, bt + 1, L * 1.8, 8);
    /* 리벳 줄 */
    ctx.fillStyle = 'rgba(18,22,34,.6)';
    var rn = Math.max(4, Math.round(v.len / 22));
    for (var i = 0; i < rn; i++) {
      var rx = -L * 0.82 + (L * 1.64) * (i / Math.max(1, rn - 1));
      ctx.beginPath(); ctx.arc(rx, by - 3, 1.3, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.28)';
      ctx.beginPath(); ctx.arc(rx - 0.5, by - 3.6, 0.8, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(18,22,34,.6)';
    }
    /* 녹슨 패치 + 긁힌 자국 (차종마다 고정 패턴) */
    var seed = v.len * 0.37 + (v.tier || 1) * 5.1;
    ctx.fillStyle = 'rgba(120,62,24,.28)';
    for (var r = 0; r < 4; r++) {
      var px = -L * 0.8 + hash1(seed + r * 3.3) * L * 1.6, py = bt + 6 + hash1(seed + r * 7.7 + 2) * (v.bodyH - 10);
      ctx.beginPath(); ctx.ellipse(px, py, 5 + hash1(seed + r * 1.9) * 8, 2.2 + hash1(seed + r * 2.7) * 2.4, hash1(seed + r) * 2, 0, TAU); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.lineWidth = 1.1;
    for (var sc = 0; sc < 3; sc++) {
      var sx0 = -L * 0.6 + hash1(seed + sc * 11.3) * L * 1.2, sy0 = bt + 10 + hash1(seed + sc * 5.9) * (v.bodyH - 16);
      ctx.beginPath(); ctx.moveTo(sx0, sy0); ctx.lineTo(sx0 + 10 + hash1(seed + sc) * 10, sy0 + 3); ctx.stroke();
    }
    ctx.restore();
  }

  function drawTankTrack(ctx, c, v, t) {
    var off = ((c.trackOff || 0) * 26) % 260;
    ctx.save();
    ctx.translate(0, 8);
    if (v.shape === 'supertank') { ctx.translate(0, 2); ctx.scale(1.13, 1.02); }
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

  /* ── 앞 범퍼 부착물(배시 무기): 길게 튀어나온 창 대신 범퍼에 딱 붙는 중장비 부착물 ──
     Lv.1 강철 범퍼 가드 → Lv.2 톱니 스파이크 → Lv.3 헤비 도저 불도저 → Lv.4 회전 톱날 → Lv.5 풀 아머 램 ── */
  var BUMPER_FRONT = {
    compact: 64, sedan: 76, suv: 84, buggy: 66, muscle: 88, super: 91, pickup: 85, humvee: 88,
    truck: 109, jeep: 83, schoolbus: 118, bigtruck: 125, firetruck: 114, miltruck: 106,
    apc: 104, mlrs: 104, tank: 115, supertank: 131
  };
  function bumperGeomArt(v) {
    var by = v.axleY + 5;
    var top = by - clamp(v.bodyH * 0.62, 18, 40);
    var bot = by + 5;
    var bx = BUMPER_FRONT[v.shape] != null ? BUMPER_FRONT[v.shape] : v.len * 0.5 - 2;
    return { bx: bx, top: top, bot: bot, by: by, h: bot - top };
  }
  function drawBumperAttach(ctx, v, lv, c, t) {
    lv = clamp(Math.floor(lv || 1), 1, 5);
    var g0 = bumperGeomArt(v), bx = g0.bx, top = g0.top, bot = g0.bot, h = g0.h, cy = (top + bot) / 2;
    var kd = clamp(v.len / 170, 0.75, 1.35);
    ctx.save();
    ctx.translate(bx, 0);
    function rivet(x, y, r) {
      r = r || 1.7;
      ctx.fillStyle = '#141b2b'; ctx.beginPath(); ctx.arc(x, y, r + 0.8, 0, TAU); ctx.fill();
      ctx.fillStyle = '#e9f1ff'; ctx.beginPath(); ctx.arc(x - 0.4, y - 0.5, r, 0, TAU); ctx.fill();
    }
    function haz(x, y, w, hh) {
      if (w <= 0 || hh <= 0) return;
      ctx.save(); rr(ctx, x, y, w, hh, 1.4); ctx.clip();
      ctx.fillStyle = '#e8b62a'; ctx.fillRect(x, y, w, hh);
      ctx.fillStyle = '#151a26';
      for (var i = -hh; i < w + hh; i += 7) {
        ctx.beginPath(); ctx.moveTo(x + i, y + hh); ctx.lineTo(x + i + 3.4, y + hh); ctx.lineTo(x + i + 3.4 + hh, y); ctx.lineTo(x + i + hh, y); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
    /* 차체-범퍼 연결 브라켓 (뒤에 먼저 그림) */
    ctx.fillStyle = '#2a3145'; ctx.strokeStyle = '#070b14'; ctx.lineWidth = 1.8;
    var st1 = h * 0.2, st2 = h * 0.68;
    rr(ctx, -8 * kd, top + st1, 11 * kd, Math.max(4.5, h * 0.13), 2); ctx.fill(); ctx.stroke();
    rr(ctx, -8 * kd, top + st2, 11 * kd, Math.max(4.5, h * 0.13), 2); ctx.fill(); ctx.stroke();
    if (lv === 1) {
      /* Lv.1 강철 범퍼 가드: 두꺼운 강철 빔 + 리벳 */
      var d1 = 8 * kd;
      var sg1 = ctx.createLinearGradient(0, top, 0, bot);
      sg1.addColorStop(0, '#f2f7ff'); sg1.addColorStop(0.32, '#a9b8cf'); sg1.addColorStop(0.72, '#5f6d86'); sg1.addColorStop(1, '#2f3850');
      ctx.beginPath();
      ctx.moveTo(-2, top); ctx.lineTo(d1, top + 1.5); ctx.lineTo(d1 + 2, top + 6); ctx.lineTo(d1 + 2, bot - 6); ctx.lineTo(d1, bot - 1.5); ctx.lineTo(-2, bot);
      ctx.closePath(); ctx.fillStyle = sg1; ctx.fill(); ctx.strokeStyle = '#070b14'; ctx.lineWidth = 2.4; ctx.lineJoin = 'round'; ctx.stroke();
      ctx.fillStyle = 'rgba(16,22,36,.4)'; ctx.fillRect(d1 * 0.3, top + 4, d1 * 0.34, h - 8);
      ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(0.5, top + 2.4, d1 - 2, 2);
      for (var r1 = 0; r1 < 4; r1++) rivet(d1 * 0.82, top + 7 + r1 * (h - 14) / 3);
    } else if (lv === 2) {
      /* Lv.2 톱니 스파이크 범퍼: 강철 빔 + 톱니 가시 + 위험 표시띠 */
      var d2 = 9 * kd, nSp = 6;
      for (var i2 = 0; i2 < nSp; i2++) {
        var sy = top + 3 + (h - 6) * (i2 + 0.5) / nSp;
        var hf = Math.min(4.4, (h - 6) / nSp * 0.48);
        ctx.beginPath(); ctx.moveTo(d2, sy - hf); ctx.lineTo(d2 + 9.5 * kd, sy); ctx.lineTo(d2, sy + hf); ctx.closePath();
        ctx.fillStyle = '#eaf0fc'; ctx.fill(); ctx.strokeStyle = '#070b14'; ctx.lineWidth = 1.8; ctx.lineJoin = 'round'; ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.65)'; ctx.beginPath(); ctx.moveTo(d2 + 1, sy - hf * 0.5); ctx.lineTo(d2 + 6.5 * kd, sy - 0.4); ctx.lineTo(d2 + 1, sy); ctx.closePath(); ctx.fill();
      }
      var sg2 = ctx.createLinearGradient(0, top, 0, bot);
      sg2.addColorStop(0, '#f4f8ff'); sg2.addColorStop(0.3, '#aebdd3'); sg2.addColorStop(0.7, '#5c6a83'); sg2.addColorStop(1, '#2b3449');
      ctx.beginPath(); ctx.moveTo(-2, top); ctx.lineTo(d2, top + 1.5); ctx.lineTo(d2 + 2, top + 6); ctx.lineTo(d2 + 2, bot - 6); ctx.lineTo(d2, bot - 1.5); ctx.lineTo(-2, bot); ctx.closePath();
      ctx.fillStyle = sg2; ctx.fill(); ctx.strokeStyle = '#070b14'; ctx.lineWidth = 2.4; ctx.lineJoin = 'round'; ctx.stroke();
      haz(0.5, cy - h * 0.14, d2 + 1, h * 0.28);
      for (var r2 = 0; r2 < 3; r2++) rivet(d2 - 2.2, top + 7 + r2 * (h - 14) / 2, 1.4);
    } else if (lv === 3) {
      /* Lv.3 헤비 도저 불도저: 유압 암 + 큼직한 불도저 삽 */
      var d3 = 16 * kd;
      ctx.strokeStyle = '#394054'; ctx.lineWidth = 4.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-8 * kd, top + h * 0.26); ctx.lineTo(1, top + h * 0.24); ctx.moveTo(-8 * kd, top + h * 0.72); ctx.lineTo(1, top + h * 0.74); ctx.stroke();
      ctx.strokeStyle = '#c9d2e0'; ctx.lineWidth = 1.7;
      ctx.beginPath(); ctx.moveTo(-2, top + h * 0.26); ctx.lineTo(2, top + h * 0.25); ctx.moveTo(-2, top + h * 0.72); ctx.lineTo(2, top + h * 0.73); ctx.stroke();
      var bg3 = ctx.createLinearGradient(0, top - 3, 0, bot + 3);
      bg3.addColorStop(0, '#f6faff'); bg3.addColorStop(0.28, '#b9c7dc'); bg3.addColorStop(0.62, '#6b7992'); bg3.addColorStop(1, '#283148');
      ctx.beginPath();
      ctx.moveTo(-1, top - 2); ctx.quadraticCurveTo(d3 * 0.72, top - 0.5, d3, top + 5);
      ctx.lineTo(d3 + 2.5, cy); ctx.lineTo(d3 - 1, bot - 5);
      ctx.quadraticCurveTo(d3 * 0.72, bot - 1, -1, bot + 2); ctx.closePath();
      ctx.fillStyle = bg3; ctx.fill(); ctx.strokeStyle = '#070b14'; ctx.lineWidth = 2.6; ctx.lineJoin = 'round'; ctx.stroke();
      ctx.strokeStyle = 'rgba(12,18,30,.45)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(2, top + h * 0.3); ctx.lineTo(d3 * 0.82, top + h * 0.31); ctx.moveTo(2, top + h * 0.68); ctx.lineTo(d3 * 0.86, top + h * 0.67); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.moveTo(0, top); ctx.quadraticCurveTo(d3 * 0.66, top + 1.5, d3 - 1, top + 6.5); ctx.lineTo(d3 - 2.5, top + 4.2); ctx.quadraticCurveTo(d3 * 0.62, top + 3.4, 0, top + 2.2); ctx.closePath(); ctx.fill();
      haz(d3 - 5.4, top + 7, 4.6, h - 14);
      for (var r3 = 0; r3 < 4; r3++) rivet(d3 * 0.36, top + 6 + r3 * (h - 12) / 3, 1.6);
    } else if (lv === 4) {
      /* Lv.4 회전 톱날 범퍼: 강철 빔 + 좌우 회전 톱날 2장 */
      var d4 = 8 * kd;
      var sg4 = ctx.createLinearGradient(0, top, 0, bot);
      sg4.addColorStop(0, '#eef3fc'); sg4.addColorStop(0.32, '#9aabc4'); sg4.addColorStop(0.72, '#4f5d76'); sg4.addColorStop(1, '#242c40');
      ctx.beginPath(); ctx.moveTo(-2, top); ctx.lineTo(d4, top + 1.5); ctx.lineTo(d4 + 2, top + 6); ctx.lineTo(d4 + 2, bot - 6); ctx.lineTo(d4, bot - 1.5); ctx.lineTo(-2, bot); ctx.closePath();
      ctx.fillStyle = sg4; ctx.fill(); ctx.strokeStyle = '#070b14'; ctx.lineWidth = 2.4; ctx.lineJoin = 'round'; ctx.stroke();
      haz(1, cy - 2.2, d4 - 1, 4.4);
      var sr = clamp(h * 0.33, 8, 20);
      var saws = [{ y: cy - sr * 0.72, ph: 0 }, { y: cy + sr * 0.72, ph: 0.4 }];
      for (var si4 = 0; si4 < saws.length; si4++) {
        var sx4 = d4 - 0.5 + sr * 0.42, sy4 = saws[si4].y;
        ctx.save(); ctx.translate(sx4, sy4); ctx.rotate(t * 7.5 + saws[si4].ph + (c && c.recoil ? c.recoil * 2.4 : 0));
        var sg4b = ctx.createRadialGradient(-sr * 0.3, -sr * 0.3, sr * 0.1, 0, 0, sr);
        sg4b.addColorStop(0, '#ffffff'); sg4b.addColorStop(0.55, '#c9d5e8'); sg4b.addColorStop(1, '#63718a');
        ctx.fillStyle = sg4b; ctx.beginPath();
        for (var k4 = 0; k4 < 20; k4++) {
          var a4 = k4 * Math.PI / 10, rad4 = (k4 % 2 === 0) ? sr : sr * 0.76;
          if (k4 === 0) ctx.moveTo(Math.cos(a4) * rad4, Math.sin(a4) * rad4); else ctx.lineTo(Math.cos(a4) * rad4, Math.sin(a4) * rad4);
        }
        ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#070b14'; ctx.lineWidth = 1.9; ctx.lineJoin = 'round'; ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, sr * 0.46, 0, TAU); ctx.fillStyle = '#3d475e'; ctx.fill(); ctx.strokeStyle = '#070b14'; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.fillStyle = '#ffd23d'; ctx.beginPath(); ctx.arc(0, 0, sr * 0.17, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(0, 0, sr * 0.58, Math.PI * 1.05, Math.PI * 1.5); ctx.stroke();
        ctx.restore();
      }
      for (var r4 = 0; r4 < 3; r4++) rivet(3.2, top + 6 + r4 * (h - 12) / 2, 1.4);
    } else {
      /* Lv.5 풀 아머 램 범퍼: 강판 + 램 프롱 + 황금 트림 + 적색 경고등 */
      var d5 = 12 * kd;
      var sg5 = ctx.createLinearGradient(0, top - 4, 0, bot + 4);
      sg5.addColorStop(0, '#f7faff'); sg5.addColorStop(0.25, '#b8c6db'); sg5.addColorStop(0.6, '#65738c'); sg5.addColorStop(1, '#242d42');
      /* 램 프롱 4개 */
      for (var p5 = 0; p5 < 4; p5++) {
        var py5 = top + 6 + (h - 12) * p5 / 3;
        ctx.beginPath(); ctx.moveTo(d5 - 1, py5 - 5.2); ctx.lineTo(d5 + 10 * kd, py5); ctx.lineTo(d5 - 1, py5 + 5.2); ctx.closePath();
        ctx.fillStyle = '#e8eefa'; ctx.fill(); ctx.strokeStyle = '#070b14'; ctx.lineWidth = 1.9; ctx.lineJoin = 'round'; ctx.stroke();
        ctx.fillStyle = '#ffd23d'; ctx.beginPath(); ctx.moveTo(d5 + 4.5 * kd, py5 - 1.7); ctx.lineTo(d5 + 9.5 * kd, py5); ctx.lineTo(d5 + 4.5 * kd, py5 + 1.7); ctx.closePath(); ctx.fill();
      }
      /* 메인 장갑 램 플레이트 */
      ctx.beginPath();
      ctx.moveTo(-3, top); ctx.lineTo(d5 * 0.72, top + 1); ctx.lineTo(d5 + 2, top + 6); ctx.lineTo(d5 + 3.5, cy); ctx.lineTo(d5 + 2, bot - 6); ctx.lineTo(d5 * 0.72, bot - 1); ctx.lineTo(-3, bot); ctx.closePath();
      ctx.fillStyle = sg5; ctx.fill(); ctx.strokeStyle = '#070b14'; ctx.lineWidth = 2.8; ctx.lineJoin = 'round'; ctx.stroke();
      /* 윗 장갑 캡 */
      ctx.beginPath(); ctx.moveTo(-3, top); ctx.lineTo(d5 * 0.72, top + 1); ctx.lineTo(d5 + 2, top + 6); ctx.lineTo(d5 - 2, top + 8.5); ctx.lineTo(-3, top + 6); ctx.closePath();
      ctx.fillStyle = '#2d374e'; ctx.fill(); ctx.strokeStyle = '#070b14'; ctx.lineWidth = 1.8; ctx.stroke();
      /* 황금 트림 + 중앙 판 */
      ctx.fillStyle = '#e8b62a'; ctx.fillRect(2, top + 9, d5 * 0.42, 2.4); ctx.fillRect(2, bot - 11.4, d5 * 0.42, 2.4);
      haz(d5 - 5.6, top + 9, 4.8, h - 18);
      for (var r5 = 0; r5 < 5; r5++) rivet(d5 - 1.6, top + 8 + r5 * (h - 16) / 4, 1.5);
      /* 적색 경고등 */
      var wl = 0.6 + 0.4 * Math.sin(t * 8);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      var wgl = ctx.createRadialGradient(d5 * 0.44, cy, 0.5, d5 * 0.44, cy, 8);
      wgl.addColorStop(0, 'rgba(255,90,110,' + (0.9 * wl).toFixed(2) + ')'); wgl.addColorStop(1, 'rgba(255,60,90,0)');
      ctx.fillStyle = wgl; ctx.beginPath(); ctx.arc(d5 * 0.44, cy, 8, 0, TAU); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#ff4d5d'; ctx.beginPath(); ctx.arc(d5 * 0.44, cy, 2.4, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#070b14'; ctx.lineWidth = 1.1; ctx.stroke();
    }
    ctx.restore();
  }

  /* ── 2026-12-23: 1번 무기 '범퍼 칼날' 전용 아트 (정비소·주행·썸네일 공용)
     앞 범퍼에 마운트한 절단 칼날 램 — Lv.1 외날 커터 → Lv.2 쌍날 소우 램 → Lv.3 굽은 톱니 쵸퍼 블레이드 ── */
  function drawBumperBlade(ctx, v, lv, c, t) {
    lv = clamp(Math.floor(lv || 1), 1, 3);
    var g0 = bumperGeomArt(v), bx = g0.bx, top = g0.top, bot = g0.bot, h = g0.h, cy = (top + bot) / 2;
    var kd = clamp(v.len / 170, 0.75, 1.35);
    var bite = (c && c.recoil ? c.recoil : 0);
    ctx.save();
    ctx.translate(bx, 0);
    function rivet(x, y, r) {
      r = r || 1.6;
      ctx.fillStyle = '#141b2b'; ctx.beginPath(); ctx.arc(x, y, r + 0.8, 0, TAU); ctx.fill();
      ctx.fillStyle = '#e9f1ff'; ctx.beginPath(); ctx.arc(x - 0.4, y - 0.5, r, 0, TAU); ctx.fill();
    }
    function steelGrad(y0, y1) {
      var g = ctx.createLinearGradient(0, y0, 0, y1);
      g.addColorStop(0, '#f8fbff'); g.addColorStop(0.28, '#c3d1e6'); g.addColorStop(0.62, '#74839d'); g.addColorStop(1, '#2b3449');
      return g;
    }
    /* 차체-범퍼 마운트 브래킷 */
    ctx.fillStyle = '#2a3145'; ctx.strokeStyle = '#070b14'; ctx.lineWidth = 1.8; ctx.lineJoin = 'round';
    rr(ctx, -9 * kd, top + h * 0.14, 13 * kd, Math.max(5, h * 0.18), 2); ctx.fill(); ctx.stroke();
    rr(ctx, -9 * kd, top + h * 0.68, 13 * kd, Math.max(5, h * 0.18), 2); ctx.fill(); ctx.stroke();
    /* 베기 반동: 칼날이 살짝 뒤로 물어뜯었다가 돌아온다 */
    ctx.save();
    ctx.translate(-bite * 2.8, 0);
    var gl = 0.55 + 0.45 * Math.sin(t * 7.5 + lv);
    if (lv === 1) {
      /* Lv.1 스크랩 커터 칼날 — 앞으로 비스듬히 뻗은 외날 절단 칼날 */
      var d1 = 19 * kd;
      ctx.beginPath();
      ctx.moveTo(-2, top + 1.5);
      ctx.lineTo(d1 * 0.52, top - 1);
      ctx.quadraticCurveTo(d1 * 0.94, cy - h * 0.16, d1 + 2 * kd, cy + h * 0.12);
      ctx.quadraticCurveTo(d1 * 0.82, bot + 2, d1 * 0.42, bot + 1);
      ctx.lineTo(-2, bot - 1);
      ctx.closePath();
      ctx.fillStyle = steelGrad(top - 2, bot + 2); ctx.fill();
      ctx.strokeStyle = '#070b14'; ctx.lineWidth = 2.4; ctx.lineJoin = 'round'; ctx.stroke();
      /* 등쪽 스크랩 철판 + 리벳 */
      ctx.fillStyle = 'rgba(22,30,46,.42)'; ctx.beginPath();
      ctx.moveTo(-1, top + 4); ctx.lineTo(d1 * 0.46, top + 2.4); ctx.lineTo(d1 * 0.50, bot - 3.2); ctx.lineTo(-1, bot - 4); ctx.closePath(); ctx.fill();
      for (var r1 = 0; r1 < 3; r1++) rivet(d1 * 0.28, top + 8 + r1 * (h - 16) / 2, 1.5);
      /* 날 끝 하이라이트 + 베기 글로우 */
      ctx.strokeStyle = 'rgba(255,255,255,.78)'; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(d1 * 0.60, top + 1.5); ctx.quadraticCurveTo(d1 * 0.95, cy - h * 0.14, d1 + 1.2 * kd, cy + h * 0.10); ctx.stroke();
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(255,236,190,' + (0.45 * gl).toFixed(2) + ')'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(d1 * 0.66, cy - h * 0.22); ctx.quadraticCurveTo(d1 * 1.0, cy - h * 0.04, d1 + 1.5 * kd, cy + h * 0.16); ctx.stroke();
      ctx.restore();
    } else if (lv === 2) {
      /* Lv.2 쌍날 소우 램 — 위아래 톱니 칼날 두 자루가 입처럼 마주 선 절단 램 */
      var d2 = 23 * kd;
      for (var side = 0; side < 2; side++) {
        var sgn = side ? 1 : -1;
        var yOut = side ? bot + 3 : top - 3, yIn = side ? cy + 0.8 : cy - 0.8, yIn2 = side ? cy + h * 0.10 : cy - h * 0.10;
        ctx.beginPath();
        ctx.moveTo(-2, yOut);
        ctx.lineTo(d2 * 0.60, yOut + sgn * 1.0);
        ctx.lineTo(d2, yIn);
        ctx.lineTo(d2 * 0.56, yIn + sgn * 0.6);
        ctx.lineTo(-2, yIn2);
        ctx.closePath();
        ctx.fillStyle = steelGrad(Math.min(yOut, yIn), Math.max(yOut, yIn)); ctx.fill();
        ctx.strokeStyle = '#070b14'; ctx.lineWidth = 2.3; ctx.lineJoin = 'round'; ctx.stroke();
        /* 앞 대각선을 따라 톱니 4개 */
        for (var s2 = 0; s2 < 4; s2++) {
          var u = (s2 + 0.32) / 4;
          var px = d2 * 0.60 + (d2 - d2 * 0.60) * u;
          var py = (yOut + sgn * 1.0) + (yIn - (yOut + sgn * 1.0)) * u;
          ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + 4.6 * kd, py + sgn * 1.4); ctx.lineTo(px - 1.4, py + sgn * 3.0); ctx.closePath();
          ctx.fillStyle = '#eef4ff'; ctx.fill(); ctx.strokeStyle = '#070b14'; ctx.lineWidth = 1.3; ctx.stroke();
        }
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(255,236,190,' + (0.4 * gl).toFixed(2) + ')'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(d2 * 0.66, yIn + sgn * 1.6); ctx.lineTo(d2 + 2 * kd, yIn); ctx.stroke();
        ctx.restore();
        rivet(d2 * 0.22, (yOut * 0.55 + yIn * 0.45), 1.4);
      }
      /* 중앙 유압 피스톤 + 경고 표시 */
      ctx.fillStyle = '#1c2130'; rr(ctx, -2, cy - 2.6, d2 * 0.40, 5.2, 2); ctx.fill();
      ctx.strokeStyle = '#070b14'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#ffd23d'; ctx.fillRect(1.5, cy - 1.0, d2 * 0.2, 2.0);
    } else {
      /* Lv.3 쵸퍼 바이저 블레이드 — 굽은 대형 톱니 칼날 + 유압 암 + 달궈진 붉은 날 */
      var d3 = 26 * kd;
      /* 유압 암 2개 */
      ctx.strokeStyle = '#394054'; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-8 * kd, top + h * 0.26); ctx.lineTo(2, cy - h * 0.16); ctx.moveTo(-8 * kd, top + h * 0.74); ctx.lineTo(2, cy + h * 0.16); ctx.stroke();
      ctx.strokeStyle = '#c9d2e0'; ctx.lineWidth = 1.7;
      ctx.beginPath(); ctx.moveTo(-3, top + h * 0.28); ctx.lineTo(2, cy - h * 0.15); ctx.moveTo(-3, top + h * 0.72); ctx.lineTo(2, cy + h * 0.15); ctx.stroke();
      /* 굽은 톱니 초승달 칼날 (바깥 원호에 톱니 11개) */
      var cxb = -4, R = d3 + 5 * kd, a0 = -1.02, a1 = 1.02, teeth = 11;
      function bladePt(a, r) { return [cxb + Math.cos(a) * r, cy + Math.sin(a) * r]; }
      ctx.beginPath();
      var p0 = bladePt(a0, d3 * 0.32), p1 = bladePt(a0, R * 0.94);
      ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]);
      for (var k3 = 1; k3 <= teeth * 2; k3++) {
        var a3 = a0 + (a1 - a0) * (k3 / (teeth * 2));
        var rr3 = (k3 % 2 === 1) ? R : R * 0.855;
        var pp = bladePt(a3, rr3);
        ctx.lineTo(pp[0], pp[1]);
      }
      var pEnd = bladePt(a1, d3 * 0.32);
      ctx.lineTo(pEnd[0], pEnd[1]);
      ctx.closePath();
      ctx.fillStyle = steelGrad(top - 8, bot + 8); ctx.fill();
      ctx.strokeStyle = '#070b14'; ctx.lineWidth = 2.6; ctx.lineJoin = 'round'; ctx.stroke();
      /* 안쪽 어두운 보강판 + 리벳 + 경고 스트라이프 */
      ctx.fillStyle = 'rgba(22,30,46,.42)'; ctx.beginPath();
      ctx.moveTo(-1, top - 1); ctx.lineTo(d3 * 0.34, top + 1); ctx.lineTo(d3 * 0.40, cy); ctx.lineTo(d3 * 0.34, bot - 1); ctx.lineTo(-1, bot + 1); ctx.closePath(); ctx.fill();
      for (var r3 = 0; r3 < 3; r3++) rivet(d3 * 0.22, cy + (r3 - 1) * h * 0.28, 1.5);
      ctx.fillStyle = '#e8b62a'; ctx.fillRect(2, top + 3, 3.4, Math.max(4, h * 0.18)); ctx.fillRect(2, bot - 3 - Math.max(4, h * 0.18), 3.4, Math.max(4, h * 0.18));
      /* 달궈진 붉은 날 글로우 */
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(255,120,70,' + (0.34 * gl).toFixed(2) + ')'; ctx.lineWidth = 5;
      ctx.beginPath();
      var gp0 = bladePt(a0 + 0.10, R * 0.80);
      ctx.moveTo(gp0[0], gp0[1]);
      for (var g3 = 1; g3 <= 10; g3++) { var ga = a0 + 0.10 + (a1 - a0 - 0.20) * (g3 / 10); var gpp = bladePt(ga, R * 0.80); ctx.lineTo(gpp[0], gpp[1]); }
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,240,220,' + (0.55 * gl).toFixed(2) + ')'; ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
      /* 열기 스파크 점 (날 끝 부근) */
      var sp = bladePt(0.15, R * 0.72);
      ctx.fillStyle = 'rgba(255,225,170,' + (0.6 + 0.4 * Math.sin(t * 12 + 1)) .toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(sp[0], sp[1], 1.5, 0, TAU); ctx.fill();
    }
    ctx.restore();
    ctx.restore();
  }

  function drawWeapon(ctx, st, c, t) {
    var w = st.weapon;
    if (!w) return;
    var v = st.v, m = weaponMount(v);
    /* 근접 무기: 1번 무기 '범퍼 칼날'은 전용 칼날 램 아트, 2번 '범퍼 배시'는 기존 범퍼 부착물 아트 */
    if (w.id === 'bumperblade') {
      drawBumperBlade(ctx, v, clamp(Math.floor(st.weaponLvl || 1), 1, 3), c, t);
      return;
    }
    if (w.kind === 'melee') {
      drawBumperAttach(ctx, v, Math.max(1, st.weaponLvl || 1), c, t);
      return;
    }
    ctx.save();
    ctx.translate(m.x, m.y);
    // mount plate
    ctx.fillStyle = '#1c2130'; rr(ctx, -8, -1, 26, 6, 2.5); ctx.fill();
    ctx.strokeStyle = '#05060c'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.rotate(S.turretAng);
    var rec = c.recoil * (w.kind === 'shell' ? 7 : (w.kind === 'missile' ? 4 : 1.8));
    ctx.translate(-rec, 0);
    var tip = 34;
    if (w.id === 'pistol') {
      ctx.fillStyle = '#3a4152'; rr(ctx, -4, -7, 26, 8, 2); ctx.fill(); ctx.strokeStyle = '#0a0c14'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = '#7b8496'; ctx.fillRect(20, -5.5, 8, 3);
      ctx.fillStyle = '#2a3145'; ctx.save(); ctx.rotate(0.28); ctx.fillRect(0, 0, 7, 11); ctx.restore();
      ctx.fillStyle = '#22283a'; rr(ctx, 2, -3, 9, 4, 1.5); ctx.fill();
      tip = 26;
    } else if (w.id === 'shotgun') {
      ctx.fillStyle = '#5a3c22'; rr(ctx, -14, -6, 20, 9, 3); ctx.fill(); ctx.strokeStyle = '#0a0c14'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = '#3a4152'; rr(ctx, 2, -8, 36, 5, 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#2a3145'; rr(ctx, 2, -2.5, 32, 4.4, 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#7b8496'; ctx.fillRect(34, -8, 5, 10); ctx.strokeRect(34, -8, 5, 10);
      tip = 40;
    } else if (w.id === 'gatling') {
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
      var bg2 = ctx.createLinearGradient(0, -7, 0, 2); bg2.addColorStop(0, '#9aa6bd'); bg2.addColorStop(0.5, '#6f7a8e'); bg2.addColorStop(1, '#3a4254');
      ctx.fillStyle = bg2; ctx.fillRect(4, -7, 36, 9);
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
    } else if (w.id === 'laser') {
      /* 앞좌석 지붕 포탑 위 레이저 캐논: 배터리 셀 + 쌍레일 배럴 + 발광 코어 */
      var lpulse = 0.65 + 0.35 * Math.sin(t * 9);
      ctx.fillStyle = '#2b3046'; rr(ctx, -14, -12, 20, 20, 4); ctx.fill(); ctx.strokeStyle = '#05060c'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = 'rgba(110,240,255,' + (0.55 + 0.35 * lpulse).toFixed(2) + ')';
      rr(ctx, -11, -8, 5, 12, 2); ctx.fill(); rr(ctx, -4, -8, 5, 12, 2); ctx.fill();
      ctx.strokeStyle = '#0c1220'; ctx.lineWidth = 1.1; ctx.stroke();
      var lg = ctx.createLinearGradient(0, -12, 0, 6); lg.addColorStop(0, '#eef4ff'); lg.addColorStop(0.45, '#8fa0bd'); lg.addColorStop(1, '#3a4560');
      ctx.fillStyle = lg; rr(ctx, -2, -10, 20, 16, 4); ctx.fill(); ctx.strokeStyle = '#05060c'; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.fillStyle = '#2a3148'; rr(ctx, 14, -8.5, 30, 5.2, 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#2a3148'; rr(ctx, 14, 1.4, 30, 5.2, 2); ctx.fill(); ctx.stroke();
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      var core = ctx.createLinearGradient(12, 0, 46, 0);
      core.addColorStop(0, 'rgba(255,70,110,.25)'); core.addColorStop(0.55, 'rgba(255,120,160,' + (0.75 + 0.2 * lpulse).toFixed(2) + ')'); core.addColorStop(1, 'rgba(255,240,250,.95)');
      ctx.fillStyle = core; rr(ctx, 12, -2.6, 34, 3.4, 1.8); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = '#d8353f'; ctx.lineWidth = 2;
      for (var lr = 0; lr < 3; lr++) { var lx4 = 20 + lr * 8; ctx.beginPath(); ctx.moveTo(lx4, -9); ctx.lineTo(lx4, 5.5); ctx.stroke(); }
      ctx.fillStyle = 'rgba(255,90,120,.95)'; ctx.beginPath(); ctx.arc(44, -2, 3.2, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,240,250,.95)'; ctx.beginPath(); ctx.arc(44, -2, 1.5, 0, TAU); ctx.fill();
      tip = 46;
    }
    if (w.kind === 'laser' && S.laserOn) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      var lgl = ctx.createRadialGradient(tip, -2, 1, tip, -2, 16);
      lgl.addColorStop(0, 'rgba(255,245,250,.95)'); lgl.addColorStop(0.4, 'rgba(255,80,120,.55)'); lgl.addColorStop(1, 'rgba(255,60,100,0)');
      ctx.fillStyle = lgl; ctx.beginPath(); ctx.arc(tip, -2, 16, 0, TAU); ctx.fill();
      ctx.restore();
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

  /* ── 헤드라이트 앞면(렌즈) 아트 좌표: 차체가 오른쪽(+x)을 향한다 ──────
     각 차종의 렌즈가 실제로 그려진 위치(오른쪽 끝, 세로 중심)를 그대로 쓴다. */
  function headlightLensArt(av) {
    var s = av.shape, xf = av.len / 2;
    switch (s) {
      case 'bike': return { x: 30.5, y: -5 };
      case 'scooter': return { x: 46.5, y: -6 };
      case 'moto': return { x: 35.5, y: -12 };
      case 'compact': return { x: 63, y: -1.5 };
      case 'sedan': return { x: 75, y: -1 };
      case 'suv': return { x: 81, y: -2 };
      case 'muscle': return { x: 83.5, y: -1.5 };
      case 'super': return { x: 86, y: 1 };
      case 'pickup': return { x: 87, y: -0.5 };
      case 'truck': return { x: 110, y: 7.5 };
      case 'bigtruck': return { x: 126, y: 9 };
      case 'jeep': return { x: 85, y: -1.5 };
      case 'apc': return { x: 96.5, y: 0 };
      case 'tank': return { x: 107.2, y: 4 };
      case 'buggy': return { x: 64.5, y: -2 };
      case 'humvee': return { x: 88, y: -5.5 };
      case 'schoolbus': return { x: xf, y: -7 };
      case 'firetruck': return { x: xf, y: -7 };
      case 'miltruck': return { x: 104, y: -5.5 };
      case 'mlrs': return { x: 96.5, y: 0 };
      case 'supertank': return { x: 120.5, y: 4 };
    }
    return { x: av.len * 0.45, y: 16 - av.bodyH * 0.45 };
  }

  /* ── 헤드라이트 빔: 렌즈 앞에서 전방(오른쪽)으로 부드럽게 넓어지며 사라지는
        사다리꼴/원뿔형 빛줄기. 동그란 원형 후광 없이 선형 그라데이션으로 그린다.
        opts: { len: 아트 단위 길이, power: 밝기 배율, spread: 퍼짐 계수, maxX: 그려질 수 있는 오른쪽 한계 } ── */
  function drawHeadlightBeam(ctx, av, opts) {
    opts = opts || {};
    var lens = headlightLensArt(av);
    var power = clamp(opts.power == null ? 1 : opts.power, 0.2, 2);
    var L = opts.len || av.len * 0.72;
    if (opts.maxX != null) L = Math.min(L, Math.max(6, opts.maxX - lens.x));
    if (!(L > 5)) return;
    var x0 = lens.x - 1.5, y0 = lens.y;
    var x1 = lens.x + L;
    var h0 = 2.3, h1 = Math.max(4.5, L * (opts.spread || 0.19));
    var drop = L * 0.05;   /* 도로 쪽으로 살짝 내려가며 비추는 각도 */
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    /* 바깥 빛줄기 */
    var g = ctx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, 'rgba(255,246,196,' + (0.46 * power).toFixed(3) + ')');
    g.addColorStop(0.28, 'rgba(255,238,164,' + (0.22 * power).toFixed(3) + ')');
    g.addColorStop(0.65, 'rgba(255,232,140,' + (0.085 * power).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(255,228,130,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x0, y0 - h0);
    ctx.lineTo(x1, y0 - h1 + drop);
    ctx.lineTo(x1, y0 + h1 + drop);
    ctx.lineTo(x0, y0 + h0);
    ctx.closePath(); ctx.fill();
    /* 안쪽 밝은 심: 렌즈 바로 앞에서 짧게 사라짐 */
    var x2 = lens.x + L * 0.55;
    var g2 = ctx.createLinearGradient(x0, 0, x2, 0);
    g2.addColorStop(0, 'rgba(255,252,226,' + (0.52 * power).toFixed(3) + ')');
    g2.addColorStop(0.4, 'rgba(255,244,190,' + (0.16 * power).toFixed(3) + ')');
    g2.addColorStop(1, 'rgba(255,240,170,0)');
    ctx.fillStyle = g2;
    ctx.beginPath();
    ctx.moveTo(x0, y0 - h0 * 0.72);
    ctx.lineTo(x2, y0 - h1 * 0.34 + drop * 0.4);
    ctx.lineTo(x2, y0 + h1 * 0.34 + drop * 0.4);
    ctx.lineTo(x0, y0 + h0 * 0.72);
    ctx.closePath(); ctx.fill();
    /* zr12: 렌즈 빛 산란 글로우 + 빔 속 반짝이는 먼지 */
    var xr0 = Math.max(16, L * 0.22);
    var hg2 = ctx.createRadialGradient(x0, y0, 1, x0, y0, xr0);
    hg2.addColorStop(0, 'rgba(255,250,220,' + (0.55 * power).toFixed(3) + ')');
    hg2.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = hg2; ctx.beginPath(); ctx.arc(x0, y0, xr0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,246,210,' + (0.12 * power).toFixed(3) + ')';
    var nowT = S.time || 0;
    for (var hi = 0; hi < 5; hi++) {
      var hu = ((hi * 0.23 + nowT * 0.11) % 1);
      var hx2 = x0 + L * (0.15 + hu * 0.8);
      var hh2 = h0 + (h1 - h0) * (hx2 - x0) / L;
      var hy2 = y0 + drop * (hx2 - x0) / L + (hash1(hi * 3.7 + Math.floor(nowT * 2) * 1.3) - 0.5) * hh2 * 1.5;
      ctx.beginPath(); ctx.arc(hx2, hy2, 1.2 + hash1(hi) * 1.4, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  function drawHeadlight(ctx, t) {
    var c = S.car, st = S.stats, v = st.v;
    if (!c || !v) return;
    var wxm = curWeather().headlight || 1;
    var inTunnel = (c.curLayer || 0) === 1;
    if (inTunnel) wxm = Math.max(wxm, 1.45);
    var av = v.base || v, sc = v.base ? (v.scale || 1) : 1;
    var power = clamp(wxm, 0.4, 1.7);
    /* 화면 폭(960) 안에서 차체 뒤 30% 지점에 놓인 차의 앞쪽으로 충분히 뻗는 길이 */
    var worldLen = clamp(av.len * sc * (1.15 + 1.05 * wxm), 150, 430);
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.ang);
    ctx.scale(sc, sc);
    drawHeadlightBeam(ctx, av, { len: worldLen / sc, power: power, spread: 0.2 });
    ctx.restore();
  }

  /* zr16: 3부위 장갑(전면·측면·후면)은 위 차종별 맞춤 장갑 모듈(drawArmor3)에서 그린다 */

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

  function drawTrackBelt(ctx, v, c, R, t) {
    var cy0 = v.axleY + v.restExt - clamp(c.comp[0], 0, 16);
    var cy1 = v.axleY + v.restExt - clamp(c.comp[1], 0, 16);
    var x0 = -v.wb / 2, x1 = v.wb / 2;
    var gy = R * 0.14 * 0.85;
    var rr2 = R * 1.14 + 4;
    var yc0 = cy0 - gy, yc1 = cy1 - gy;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x0, yc0, rr2, Math.PI / 2, Math.PI * 1.5);
    ctx.lineTo(x1, yc1 - rr2);
    ctx.arc(x1, yc1, rr2, Math.PI * 1.5, Math.PI / 2);
    ctx.lineTo(x0, yc0 + rr2);
    ctx.closePath();
    ctx.fillStyle = '#1c2030'; ctx.fill();
    ctx.strokeStyle = '#05060c'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.strokeStyle = '#4a5468'; ctx.lineWidth = 2;
    var moving = (c.wheelAng && c.wheelAng[0]) || 0;
    for (var k = 0; k < 16; k++) {
      var u = (((k / 16) + moving * 0.014) % 1 + 1) % 1;
      var bx = x0 + (x1 - x0) * u;
      ctx.beginPath(); ctx.moveTo(bx, yc0 - rr2 + 2); ctx.lineTo(bx + 3.4, yc0 - rr2 + 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(bx, yc0 + rr2 - 2); ctx.lineTo(bx + 3.4, yc0 + rr2 - 2); ctx.stroke();
    }
    ctx.restore();
  }

  function drawVehicleWheels(ctx, v, paintId, c, R, t) {
    var by = v.axleY + 5, wstyle = v.shape === 'bike' ? 'bike' : null;
    var wlv = clamp(((SAVE_OVERRIDE || save).parts && (SAVE_OVERRIDE || save).parts.wheels) || 0, 0, 5);
    if (v.shape === 'tank' || v.shape === 'supertank') {
      drawTankTrack(ctx, c, v, t);
      return;
    }
    if (wlv >= 5) drawTrackBelt(ctx, v, c, R, t);
    for (var i = 0; i < 2; i++) {
      var cxw = i === 0 ? -v.wb / 2 : v.wb / 2;
      var cyw = v.axleY + v.restExt - clamp(c.comp[i], 0, 16);
      ctx.strokeStyle = '#222736'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cxw * 0.72, by - 2); ctx.lineTo(cxw, cyw); ctx.stroke();
      /* 쇼바 실린더 + 코일 스프링 */
      ctx.strokeStyle = '#7b8699'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(cxw * 0.72, by - 1); ctx.lineTo(cxw * 0.82, by + 4); ctx.stroke();
      ctx.strokeStyle = '#c9d2e0'; ctx.lineWidth = 1.3;
      var spx0 = cxw * 0.72, spy0 = by + 1, spx1 = cxw * 0.9, spy1 = cyw - R * 0.62;
      ctx.beginPath();
      for (var sk = 0; sk <= 6; sk++) { var stt = sk / 6, sxk = spx0 + (spx1 - spx0) * stt + (sk % 2 ? 2.4 : -2.4), syk = spy0 + (spy1 - spy0) * stt; if (sk === 0) ctx.moveTo(sxk, syk); else ctx.lineTo(sxk, syk); }
      ctx.stroke();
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
      drawWheel(ctx, 0, mcy, R, (c.wheelAng[0] + c.wheelAng[1]) / 2, '#7b8699', null, wlv);
    }
    if (v.shape === 'truck' || v.shape === 'bigtruck') {
      ctx.save(); ctx.globalAlpha = 0.45;
      drawWheel(ctx, -v.wb / 2 - 11, v.axleY + v.restExt - clamp(c.comp[0], 0, 16), R * 0.96, c.wheelAng[0], '#6b7488', null, wlv);
      ctx.restore();
    }
    var rim = (PAINTS[paintId] || PAINTS.red).rim;
    drawWheel(ctx, -v.wb / 2, v.axleY + v.restExt - clamp(c.comp[0], 0, 16), R, c.wheelAng[0], rim, wstyle, wlv);
    drawWheel(ctx, v.wb / 2, v.axleY + v.restExt - clamp(c.comp[1], 0, 16), R, c.wheelAng[1], rim, wstyle, wlv);
  }

  function drawVehicle(ctx, t) {
    var c = S.car, st = S.stats;
    if (!c) return;
    var v = st.v, k = v.base ? (v.scale || 1) : 1, av = v.base || v;
    var paintId = (SAVE_OVERRIDE || save).paint;
    var by = av.axleY + 5, bt = by - av.bodyH, xr = -av.len / 2, xf = av.len / 2, R = av.wheelR;
    // shadow (확대된 실효 치수)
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
    ctx.scale(k, k);
    var cA = c;
    if (k !== 1) {
      cA = {
        comp: [(c.comp && c.comp[0] || 0) / k, (c.comp && c.comp[1] || 0) / k], wheelAng: c.wheelAng, trackOff: c.trackOff,
        recoil: c.recoil, muzzle: c.muzzle, vulcanSpin: c.vulcanSpin, hp: c.hp, boosting: c.boosting,
        armorLv: c.armorLv, armorDur: c.armorDur, armorMax: c.armorMax, armorHit: c.armorHit
      };
    }
    var stA = k === 1 ? st : Object.assign({}, st, { v: av });
    // boost flame behind (아트 좌표): 부스터가 있으면 뒷좌석 지붕 위 노즐에서, 없으면 기존 후미 분사
    if (c.boosting) {
      var blP = clamp(((SAVE_OVERRIDE || save).parts && (SAVE_OVERRIDE || save).parts.boost) || 0, 0, 5);
      if (blP > 0) {
        drawBoostFlames(ctx, av, blP, t);
      } else {
        var ey = av.axleY - 2, fl = 0.72 + 0.28 * Math.sin(t * 46);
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
    }
    drawVehicleWheels(ctx, av, paintId, cA, R, t);
    drawCarBody(ctx, av, paintId, stA, t, cA);
    drawCarSheen(ctx, av, paintId, cA, t);
    drawGarageRearMods(ctx, av, stA, cA, t);
    drawGarageBodyMods(ctx, av, stA, cA, t);
    drawBoosterMods(ctx, av, stA, cA, t);
    drawExhaustMods(ctx, av, stA, cA, t);
    drawBodyDamage(ctx, av, stA, cA);
    drawArmor3(ctx, av, stA, t, cA);
    drawDecalLayer(ctx, av);
    drawWeapon(ctx, stA, cA, t);
    /* zr12: 배기구 열기 글로우 (주행 중) */
    if (S.mode === 'running') {
      var hgx = xr - 4, hgy = av.axleY - 2, hgl = 0.35 + 0.25 * Math.sin(t * 21);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      var hgg = ctx.createRadialGradient(hgx, hgy, 1, hgx, hgy, 13);
      hgg.addColorStop(0, 'rgba(255,170,80,' + (hgl * (c.boosting ? 0.75 : 0.32)).toFixed(2) + ')');
      hgg.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = hgg; ctx.beginPath(); ctx.arc(hgx, hgy, 13, 0, TAU); ctx.fill();
      ctx.restore();
    }
    // taillight glow (헤드라이트는 drawHeadlight의 전방 빔이 담당 — 원형 후광 제거)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(255,60,80,.5)'; ctx.beginPath(); ctx.arc(xr + 4, 2 - av.bodyH * 0.25, 7, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.restore();
  }

  /* ── 정비소(동구 정비소) 창고 장면 ─────────────────────────────────── */
  function garageOverlayMode() {
    try { return !window.matchMedia || window.matchMedia('(min-width: 860px)').matches; } catch (e) { return true; }
  }

  function garageCarFor(st, t) {
    return {
      x: 0, y: 0, vx: 0, vy: 0, ang: 0, av: 0,
      wheelAng: [t * 0.5, t * 0.5], comp: [3, 3], contact: [true, true], N: [0, 0],
      fuel: st.fuelMax, hp: st.hpMax, boost: 1, boosting: false, onGround: true,
      airTime: 0, stuckT: 0, moved: false, recoil: 0, muzzle: 0, hurtFlash: 0, dead: false,
      weaponCd: 0, vulcanSpin: 0, flameTick: 0, curLayer: 0, canDeck: false, launchT: 0,
      jumpCd: 0, jumpLatch: false, jumped: false, rolled: false,
      ammo: st.weapon ? st.weaponAmmo : 0,
      armorLv: { front: st.armor.front, side: st.armor.side, rear: st.armor.rear },
      armorDur: { front: st.armorMax.front, side: st.armorMax.side, rear: st.armorMax.rear },
      armorMax: { front: st.armorMax.front, side: st.armorMax.side, rear: st.armorMax.rear },
      armorHit: { front: 0, side: 0, rear: 0 }, bodyHits: 0, wasBoost: false, trackOff: t * 0.25
    };
  }

  /* 부품 업그레이드가 차량 외형에 보이도록: 부스터(니트로→쌍발 로켓) · 연료통(제리캔→대형 탱크) · 미션(변속기) */
  /* ── 부스터(뒷좌석 지붕 위): Lv.1~3 니트로 실린더 · Lv.4~5 로켓 부스터, 분사구는 뒤쪽(왼쪽) ──
     앞 범퍼 부착물 → 보닛 위 엔진 → 앞좌석 지붕 위 무기 → 뒷좌석 지붕 위 부스터 순서 구도 ── */
  function drawBoosterMods(ctx, v, st, gc, t) {
    var p = (SAVE_OVERRIDE || save).parts || {};
    var bl = clamp(p.boost || 0, 0, 5);
    if (bl <= 0) return;
    var bm = BOOSTER_MOUNT[v.shape] || { x: -v.len * 0.30, y: (v.axleY + 5) - v.bodyH, t: 0 };
    var d = boosterDimsArt(v, bl);
    ctx.save();
    ctx.translate(bm.x, bm.y);
    if (bm.t) ctx.rotate(bm.t);
    /* 지붕 장착 레일 · 브래킷 */
    ctx.fillStyle = '#1c2233'; ctx.strokeStyle = '#070b14'; ctx.lineWidth = 1.5;
    rr(ctx, -2.5, -2.4, d.len + 5.5, 3.4, 1.6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3a455c';
    var nBr = bl >= 4 ? 2 : (d.n + 1);
    for (var b = 0; b < nBr; b++) {
      var bx = d.len * (b + 0.5) / nBr;
      ctx.fillRect(bx - 1.7, -6, 3.4, 5.5);
    }
    if (bl <= 3) {
      var tkH = d.tkH, tkW = d.tkW;
      for (var ti = 0; ti < d.n; ti++) {
        var bx1 = ti * (tkW + 2), by1 = -tkH - 0.5;
        var bgr = ctx.createLinearGradient(0, by1, 0, by1 + tkH);
        if (bl === 1) { bgr.addColorStop(0, '#cfd8e6'); bgr.addColorStop(0.45, '#8b97ad'); bgr.addColorStop(1, '#3c475c'); }
        else if (bl === 2) { bgr.addColorStop(0, '#bfe6ff'); bgr.addColorStop(0.45, '#4a9df2'); bgr.addColorStop(1, '#123a8f'); }
        else { bgr.addColorStop(0, '#9df3ff'); bgr.addColorStop(0.45, '#3a8cff'); bgr.addColorStop(1, '#5b2bd6'); }
        ctx.fillStyle = bgr; rr(ctx, bx1, by1, tkW, tkH, tkH * 0.46); ctx.fill();
        ctx.strokeStyle = '#06121f'; ctx.lineWidth = 1.8; ctx.stroke();
        ctx.fillStyle = 'rgba(8,14,26,.55)';
        ctx.fillRect(bx1 + tkW * 0.18, by1 + 1, 2.2, tkH - 2);
        ctx.fillRect(bx1 + tkW * 0.76, by1 + 1, 2.2, tkH - 2);
        if (bl >= 2) {
          var gl = 0.6 + 0.4 * Math.sin(t * 6 + ti * 1.3);
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = 'rgba(150,245,255,' + (0.35 * gl).toFixed(2) + ')';
          rr(ctx, bx1 + tkW * 0.3, by1 + tkH * 0.3, tkW * 0.34, tkH * 0.36, 2); ctx.fill();
          ctx.restore();
          ctx.fillStyle = '#d8fbff'; rr(ctx, bx1 + tkW * 0.35, by1 + tkH * 0.37, tkW * 0.24, tkH * 0.22, 1.5); ctx.fill();
        } else {
          ctx.fillStyle = '#c98a2e'; rr(ctx, bx1 + tkW * 0.34, by1 + tkH * 0.3, tkW * 0.28, tkH * 0.36, 1.5); ctx.fill();
        }
        if (bl >= 3) { ctx.fillStyle = '#e8b62a'; ctx.fillRect(bx1 + tkW * 0.1, by1 + tkH * 0.48, tkW * 0.8, 1.8); }
      }
      /* 뒤쪽(왼쪽) 노즐 분사구 */
      ctx.fillStyle = bl >= 3 ? '#1b2030' : '#2a3145';
      rr(ctx, -5.5, -d.tkH * 0.8, 6, d.tkH * 0.42, 1.8); ctx.fill(); ctx.strokeStyle = '#06121f'; ctx.lineWidth = 1.4; ctx.stroke();
      if (bl >= 3) { ctx.fillStyle = '#ffd23d'; ctx.fillRect(-5.5, -d.tkH * 0.8, 1.8, d.tkH * 0.42); }
    } else {
      var rkH = d.rkH, rkL = d.rkL;
      for (var ri = 0; ri < d.n; ri++) {
        var ry = -rkH - 1 - ri * (rkH + 2), rx = 0;
        /* 꼬리 날개 (왼쪽) */
        ctx.fillStyle = ri ? '#c9a23a' : '#2d3345'; ctx.strokeStyle = '#06121f'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(rx + 2, ry + 1); ctx.lineTo(rx - 2, ry - rkH * 0.36); ctx.lineTo(rx + rkH * 0.42, ry + 1); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(rx + 2, ry + rkH - 1); ctx.lineTo(rx - 2, ry + rkH + rkH * 0.36); ctx.lineTo(rx + rkH * 0.42, ry + rkH - 1); ctx.closePath(); ctx.fill(); ctx.stroke();
        /* 로켓 본체 */
        var rgr = ctx.createLinearGradient(0, ry, 0, ry + rkH);
        rgr.addColorStop(0, '#ffffff'); rgr.addColorStop(0.35, '#b7c4da'); rgr.addColorStop(0.7, '#7b879e'); rgr.addColorStop(1, '#333b4e');
        ctx.fillStyle = rgr; rr(ctx, rx, ry, rkL, rkH, rkH * 0.46); ctx.fill();
        ctx.strokeStyle = '#0c101c'; ctx.lineWidth = 1.8; ctx.stroke();
        /* 앞쪽(오른쪽) 노즈 콘 */
        ctx.fillStyle = bl >= 5 ? '#e8b62a' : '#d8353f';
        ctx.beginPath(); ctx.moveTo(rx + rkL * 0.8, ry + 0.8); ctx.lineTo(rx + rkL, ry + rkH * 0.5); ctx.lineTo(rx + rkL * 0.8, ry + rkH - 0.8); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillRect(rx + rkL * 0.22, ry + 1.8, rkL * 0.5, 1.8);
        /* 뒤쪽(왼쪽) 노즐 */
        ctx.fillStyle = bl >= 5 ? '#e8b62a' : '#2d3345'; ctx.strokeStyle = '#06121f'; ctx.lineWidth = 1.4;
        rr(ctx, rx - 4.5, ry + rkH * 0.2, 5.5, rkH * 0.6, 1.8); ctx.fill(); ctx.stroke();
        if (bl >= 5) { ctx.fillStyle = '#ffd23d'; ctx.beginPath(); ctx.arc(rx + rkL * 0.6, ry + rkH * 0.5, 1.8, 0, TAU); ctx.fill(); }
      }
    }
    ctx.restore();
  }
  /* 부스터 분사 불꽃: 뒷좌석 지붕 위 부스터의 뒤쪽(왼쪽) 노즐에서 뒤로 뿜는다 */
  function drawBoostFlames(ctx, v, bl, t) {
    var bm = BOOSTER_MOUNT[v.shape] || { x: -v.len * 0.30, y: (v.axleY + 5) - v.bodyH, t: 0 };
    var d = boosterDimsArt(v, bl);
    var fl = 0.72 + 0.28 * Math.sin(t * 46);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(bm.x, bm.y);
    if (bm.t) ctx.rotate(bm.t);
    var jets = [];
    if (bl <= 3) { jets.push({ y: -d.tkH * 0.58, w: Math.max(5, d.tkH * 0.42), len: 26 + bl * 7 }); }
    else if (bl === 4) { jets.push({ y: -d.rkH * 0.5 - 1, w: d.rkH * 0.52, len: 40 }); }
    else { jets.push({ y: -d.rkH * 0.5 - 1, w: d.rkH * 0.52, len: 50 }); jets.push({ y: -d.rkH * 1.5 - 3, w: d.rkH * 0.52, len: 50 }); }
    for (var i = 0; i < jets.length; i++) {
      var j = jets[i], jx = -5.5;
      var fg = ctx.createLinearGradient(jx, 0, jx - j.len * fl, 0);
      fg.addColorStop(0, 'rgba(120,215,255,.95)'); fg.addColorStop(0.45, 'rgba(80,150,255,.6)'); fg.addColorStop(1, 'rgba(80,120,255,0)');
      ctx.fillStyle = fg;
      ctx.beginPath(); ctx.moveTo(jx, j.y - j.w * 0.5); ctx.lineTo(jx - j.len * fl, j.y); ctx.lineTo(jx, j.y + j.w * 0.5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,244,190,.95)';
      ctx.beginPath(); ctx.moveTo(jx, j.y - j.w * 0.28); ctx.lineTo(jx - j.len * fl * 0.52, j.y); ctx.lineTo(jx, j.y + j.w * 0.28); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function drawGarageRearMods(ctx, v, st, gc, t) {
    var p = (SAVE_OVERRIDE || save).parts || {};
    var by = v.axleY + 5, bt = by - v.bodyH, L = v.len / 2;
    var isTiny = (v.shape === 'bike' || v.shape === 'scooter' || v.shape === 'moto');
    var sc = clamp(v.len / 170, 0.72, 1.45);

    /* 연료통: Lv.1 제리캔 → Lv.2 대형 캔 → Lv.3 외부 보조탱크 → Lv.4 쌍발 롱탱크 → Lv.5 플라즈마 코어 */
    var fl = clamp(p.fuel || 0, 0, 5);
    if (fl > 0) {
      if (fl <= 2) {
        var fw = (14 + fl * 2) * sc, fh = (17 + fl * 3) * sc;
        var fx = -L + 2, fy = bt + Math.max(1, v.bodyH * 0.08) - (fl === 2 ? 4 : 0);
        ctx.fillStyle = fl === 1 ? '#f2c218' : '#e05a2a'; rr(ctx, fx, fy, fw, fh, 3 + fl); ctx.fill();
        ctx.strokeStyle = '#3a2404'; ctx.lineWidth = 1.8; ctx.stroke();
        ctx.fillStyle = '#3a2404'; ctx.fillRect(fx + fw * 0.22, fy - 4, fw * 0.46, 4);
        ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(fx + fw * 0.32, fy + fh * 0.3); ctx.lineTo(fx + fw * 0.68, fy + fh * 0.3); ctx.moveTo(fx + fw * 0.5, fy + fh * 0.16); ctx.lineTo(fx + fw * 0.5, fy + fh * 0.78); ctx.stroke();
      } else if (fl === 3) {
        var tw = clamp(v.len * 0.3, 30, 66), th2 = clamp(v.bodyH * 0.3, 11, 17);
        var tx = -L + 4, ty = by - th2 - 3;
        var tg = ctx.createLinearGradient(0, ty, 0, ty + th2); tg.addColorStop(0, '#f2c218'); tg.addColorStop(0.5, '#c98d10'); tg.addColorStop(1, '#7a5406');
        ctx.fillStyle = tg; rr(ctx, tx, ty, tw, th2, th2 * 0.5); ctx.fill();
        ctx.strokeStyle = '#3a2404'; ctx.lineWidth = 1.8; ctx.stroke();
        ctx.fillStyle = '#3a2404'; rr(ctx, tx + tw * 0.2, ty - 4, 6, 4, 1.5); ctx.fill(); rr(ctx, tx + tw * 0.62, ty - 4, 6, 4, 1.5); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(tx + 4, ty + 2, tw - 8, 2);
      } else if (fl === 4) {
        var tw2 = clamp(v.len * 0.36, 38, 80), th3 = clamp(v.bodyH * 0.25, 11, 16);
        for (var fj = 0; fj < 2; fj++) {
          var tx2 = -L + 2 + fj * 2, ty2 = bt + 2 + fj * (th3 + 4) - (fj ? 2 : 0);
          var tg2 = ctx.createLinearGradient(0, ty2, 0, ty2 + th3); tg2.addColorStop(0, '#eef3ff'); tg2.addColorStop(0.5, '#9aa7be'); tg2.addColorStop(1, '#4a566c');
          ctx.fillStyle = tg2; rr(ctx, tx2, ty2, tw2, th3, th3 * 0.5); ctx.fill();
          ctx.strokeStyle = '#121826'; ctx.lineWidth = 1.8; ctx.stroke();
          ctx.fillStyle = '#e8b62a'; ctx.fillRect(tx2 + tw2 * 0.18, ty2 + 1, 4, th3 - 2); ctx.fillRect(tx2 + tw2 * 0.68, ty2 + 1, 4, th3 - 2);
        }
      } else {
        var cw = clamp(v.len * 0.34, 36, 74), ch = clamp(v.bodyH * 0.5, 18, 30);
        var cx2 = -L - cw * 0.42, cy2 = by - ch - 4;
        var cg = ctx.createLinearGradient(cx2, 0, cx2 + cw, 0);
        cg.addColorStop(0, '#0d2b45'); cg.addColorStop(0.5, '#9df3ff'); cg.addColorStop(1, '#0d2b45');
        ctx.fillStyle = cg; rr(ctx, cx2, cy2, cw, ch, ch * 0.3); ctx.fill();
        ctx.strokeStyle = '#06121f'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#1b2030'; rr(ctx, cx2 + cw * 0.12, cy2 - 3, cw * 0.14, ch + 6, 3); ctx.fill(); rr(ctx, cx2 + cw * 0.74, cy2 - 3, cw * 0.14, ch + 6, 3); ctx.fill();
        var pulse = 0.6 + 0.4 * Math.sin(t * 6);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(120,240,255,' + (0.45 * pulse).toFixed(2) + ')';
        ctx.beginPath(); ctx.ellipse(cx2 + cw * 0.5, cy2 + ch * 0.5, cw * 0.42, ch * 0.5, 0, 0, TAU); ctx.fill();
        ctx.restore();
        ctx.fillStyle = '#e8fbff'; ctx.font = '900 ' + Math.max(7, ch * 0.34) + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('⚛', cx2 + cw * 0.5, cy2 + ch * 0.5 + 1);
        ctx.textAlign = 'left';
      }
    }

    /* 미션(변속기): 변속기 하우징 + 기어 */
    var gb = clamp(p.gearbox || 0, 0, 5);
    if (gb > 0) {
      var gx = -L * 0.26, gy = by - 3, gs = (9 + gb * 2.2) * sc;
      var gg = ctx.createLinearGradient(0, gy - gs, 0, gy + gs * 0.4);
      gg.addColorStop(0, '#eef4ff'); gg.addColorStop(0.5, '#9aa7be'); gg.addColorStop(1, '#3f495c');
      ctx.fillStyle = gg; rr(ctx, gx - gs, gy - gs * 0.52, gs * 1.9, gs * 0.92, 4); ctx.fill();
      ctx.strokeStyle = '#0c101c'; ctx.lineWidth = 1.6; ctx.stroke();
      var nGear = Math.min(4, 1 + Math.floor(gb / 2));
      for (var gg2 = 0; gg2 < nGear; gg2++) {
        var gcx = gx - gs * 0.52 + gg2 * gs * 0.52;
        ctx.fillStyle = gb >= 4 ? '#ffd23d' : '#5b6880';
        ctx.beginPath(); ctx.arc(gcx, gy - gs * 0.06, gs * 0.25, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#0c101c'; ctx.lineWidth = 1.2; ctx.stroke();
        ctx.fillStyle = '#1b2030'; ctx.beginPath(); ctx.arc(gcx, gy - gs * 0.06, gs * 0.09, 0, TAU); ctx.fill();
      }
    }
  }

  /* 배기관: Lv.0 순정 단일 → Lv.1 트윈 스틸 머플러 → Lv.2 크롬 스포츠 듀얼 → Lv.3 랠리 스택 → Lv.4 헤비 스택 트윈 → Lv.5 파이어 하이퍼 */
  function drawExhaustMods(ctx, v, st, gc, t) {
    var exl = clamp(((SAVE_OVERRIDE || save).parts && (SAVE_OVERRIDE || save).parts.exhaust) || 0, 0, 5);
    var by = v.axleY + 5, bt = by - v.bodyH, L = v.len / 2;
    var sc = clamp(v.len / 170, 0.72, 1.45);
    var y0 = by - 4;
    if (exl === 0) {
      /* 순정 단일 파이프 */
      var pw0 = 4.6 * sc;
      ctx.fillStyle = '#8f99ad'; rr(ctx, -L * 0.58, y0 - pw0 / 2, L * 0.58 + 6 * sc, pw0, pw0 / 2); ctx.fill();
      ctx.strokeStyle = '#1b2030'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = '#20263a'; ctx.beginPath(); ctx.ellipse(-L * 0.58, y0, 2.2 * sc, pw0 * 0.7, 0, 0, TAU); ctx.fill();
      return;
    }
    if (exl === 1) {
      /* 트윈 스틸 머플러: 머플러 통 + 두 갈래 테일 파이프 */
      var mh = 10 * sc, mw = 26 * sc, mx = -L * 0.84, my = y0 - mh - 1;
      var mg = ctx.createLinearGradient(0, my, 0, my + mh); mg.addColorStop(0, '#eef3fb'); mg.addColorStop(0.5, '#9aa7be'); mg.addColorStop(1, '#4c566c');
      ctx.fillStyle = mg; rr(ctx, mx, my, mw, mh, mh * 0.45); ctx.fill();
      ctx.strokeStyle = '#0c101c'; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(mx + mw * 0.3, my + 1, 2.4, mh - 2); ctx.fillRect(mx + mw * 0.66, my + 1, 2.4, mh - 2);
      for (var k1 = 0; k1 < 2; k1++) {
        var py1 = my + mh * (k1 ? 0.7 : 0.3);
        ctx.fillStyle = '#b7c2d1'; rr(ctx, mx - 16 * sc, py1 - 2.4 * sc, 18 * sc, 4.8 * sc, 2.4 * sc); ctx.fill();
        ctx.strokeStyle = '#0c101c'; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.fillStyle = '#20263a'; ctx.beginPath(); ctx.ellipse(mx - 16 * sc, py1, 1.8 * sc, 2.6 * sc, 0, 0, TAU); ctx.fill();
      }
      return;
    }
    if (exl === 2) {
      /* 크롬 스포츠 듀얼: 크게 뻗은 크롬 듀얼 파이프 */
      for (var k2 = 0; k2 < 2; k2++) {
        var oy2 = (k2 === 0 ? -6.5 : 2.5) * sc;
        var pl2 = L * 0.55 + 14 * sc;
        ctx.save(); ctx.translate(-L * 0.47, y0 - 2 + oy2); ctx.rotate(-0.13);
        var cgd = ctx.createLinearGradient(0, -3.6 * sc, 0, 3.6 * sc);
        cgd.addColorStop(0, '#ffffff'); cgd.addColorStop(0.35, '#c9d6ea'); cgd.addColorStop(0.7, '#7b8aa5'); cgd.addColorStop(1, '#3d475e');
        ctx.fillStyle = cgd; rr(ctx, -pl2, -3.6 * sc, pl2, 7.2 * sc, 3.6 * sc); ctx.fill();
        ctx.strokeStyle = '#0c101c'; ctx.lineWidth = 1.7; ctx.stroke();
        ctx.fillStyle = '#0d1424'; ctx.beginPath(); ctx.ellipse(-pl2, 0, 2.4 * sc, 3.8 * sc, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#28b6ff'; ctx.beginPath(); ctx.ellipse(-pl2 + 0.6, 0, 1.1 * sc, 2.4 * sc, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillRect(-pl2 + 6 * sc, -2.2 * sc, pl2 * 0.62, 1.4 * sc);
        ctx.restore();
      }
      return;
    }
    /* Lv.3~5: 위로 솟은 스택 배기 */
    var nS = exl >= 4 ? 2 : 1;
    var stackH = (exl >= 5 ? 30 : exl >= 4 ? 26 : 18) * sc;
    var sw = (exl >= 4 ? 9 : 8) * sc;
    var xs = nS === 2 ? [-L * 0.6, -L * 0.4] : [-L * 0.5];
    for (var si = 0; si < nS; si++) {
      var sx = xs[si];
      var sy0 = bt + 10 * sc, sy1 = bt - stackH;
      var sh2 = sy0 - sy1;
      var sgd = ctx.createLinearGradient(sx - sw / 2, 0, sx + sw / 2, 0);
      if (exl >= 5) { sgd.addColorStop(0, '#5d2a12'); sgd.addColorStop(0.35, '#ffd66b'); sgd.addColorStop(0.55, '#eef3ff'); sgd.addColorStop(0.8, '#ff8a3c'); sgd.addColorStop(1, '#5d2a12'); }
      else if (exl === 4) { sgd.addColorStop(0, '#3a4254'); sgd.addColorStop(0.4, '#eef3fb'); sgd.addColorStop(0.65, '#9aa7be'); sgd.addColorStop(1, '#2d3345'); }
      else { sgd.addColorStop(0, '#5d6a80'); sgd.addColorStop(0.45, '#eef3fb'); sgd.addColorStop(1, '#3a4254'); }
      ctx.fillStyle = sgd; rr(ctx, sx - sw / 2, sy1, sw, sh2, 2.5); ctx.fill();
      ctx.strokeStyle = '#0c101c'; ctx.lineWidth = 1.8; ctx.stroke();
      /* 꺾인 배기구 입구 */
      ctx.fillStyle = exl >= 5 ? '#ff7a2a' : '#2a3145';
      ctx.beginPath(); ctx.moveTo(sx - sw / 2, sy1 + 2); ctx.lineTo(sx + sw / 2, sy1 - 2.5 * sc); ctx.lineTo(sx + sw / 2, sy1 + 3.5 * sc); ctx.lineTo(sx - sw / 2, sy1 + 6 * sc); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#0c101c'; ctx.lineWidth = 1.6; ctx.stroke();
      /* 방열판 밴드 */
      ctx.fillStyle = exl >= 4 ? '#c9a23a' : '#8f99ad';
      ctx.fillRect(sx - sw / 2 - 1, bt - stackH * 0.45, sw + 2, 3.2 * sc);
      ctx.fillRect(sx - sw / 2 - 1, bt - stackH * 0.12, sw + 2, 3.2 * sc);
      if (exl >= 4) {
        /* 플래퍼 캡 */
        ctx.fillStyle = '#1b2030'; ctx.beginPath(); ctx.ellipse(sx - sw * 0.35, sy1 - 2.5 * sc, sw * 0.55, 2.2 * sc, -0.4, 0, TAU); ctx.fill();
      }
      if (exl >= 5) {
        /* 파이어 하이퍼: 배기구 화염 + 열광 */
        var fl5 = 0.72 + 0.28 * Math.sin(t * 22 + si * 1.7);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        var fg = ctx.createRadialGradient(sx, sy1, 1, sx, sy1, 26 * fl5);
        fg.addColorStop(0, 'rgba(255,240,180,.95)'); fg.addColorStop(0.4, 'rgba(255,140,40,.7)'); fg.addColorStop(1, 'rgba(255,80,20,0)');
        ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(sx, sy1, 26 * fl5, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,235,160,.95)';
        ctx.beginPath(); ctx.moveTo(sx - sw * 0.42, sy1 + 1); ctx.quadraticCurveTo(sx, sy1 - (18 + 8 * fl5) * sc, sx + sw * 0.42, sy1 + 1); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(120,200,255,.85)';
        ctx.beginPath(); ctx.moveTo(sx - sw * 0.2, sy1 + 1); ctx.quadraticCurveTo(sx, sy1 - (10 + 5 * fl5) * sc, sx + sw * 0.2, sy1 + 1); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    }
    /* 스택 지지 브래킷 */
    if (nS === 2) { ctx.strokeStyle = '#2a3145'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(xs[0], bt + 3); ctx.lineTo(xs[1], bt + 3); ctx.stroke(); }
  }

  /* 엔진(인테이크→트윈터보→슈퍼차저→빅 블로워→제트 터빈) · 차체 장갑(롤케이지) 외형 */
  /* ── 보닛(후드) 위 노출형 엔진(매드맥스 머슬카 스타일) ─────────────
     Lv.1 스크랩 2기통 → Lv.2 트윈 터보 V4 → Lv.3 머슬 V8 → Lv.4 슈퍼차저 V10 → Lv.5 제트 터빈 X ── */
  function drawHoodEngine(ctx, v, eng, t) {
    var em = ENGINE_MOUNT[v.shape];
    if (!em) return;
    var s = engineScaleArt(v);
    ctx.save();
    ctx.translate(em.x, em.y);
    if (em.a) ctx.rotate(em.a);
    function pipe(x0, y0, x1, y1, cx, cy, lw, col) {
      ctx.strokeStyle = col || '#1b2130'; ctx.lineWidth = (lw || 3.4); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1); ctx.stroke();
    }
    if (eng === 1) {
      /* Lv.1 스크랩 2기통: 투박한 노출 블록 + 작은 공기필터 */
      var w = 24 * s, h = 11 * s;
      ctx.fillStyle = '#1a2030'; rr(ctx, -w / 2 - 1.5 * s, -1.8 * s, w + 3 * s, 3.2 * s, 1.2 * s); ctx.fill();
      var g1 = ctx.createLinearGradient(0, -h, 0, 0); g1.addColorStop(0, '#93a0b5'); g1.addColorStop(0.45, '#566176'); g1.addColorStop(1, '#262e40');
      ctx.fillStyle = g1; rr(ctx, -w / 2, -h, w, h, 2.4 * s); ctx.fill(); ctx.strokeStyle = '#080c16'; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.fillStyle = 'rgba(150,86,34,.45)'; ctx.beginPath(); ctx.ellipse(-w * 0.26, -h * 0.45, w * 0.12, h * 0.26, 0.2, 0, TAU); ctx.fill();
      for (var c1 = 0; c1 < 2; c1++) {
        var cx1 = -w * 0.28 + c1 * w * 0.42;
        ctx.fillStyle = '#2d3548'; rr(ctx, cx1, -h - 2.4 * s, w * 0.22, 3.6 * s, 1.2 * s); ctx.fill(); ctx.strokeStyle = '#080c16'; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.fillStyle = '#eef3ff'; ctx.beginPath(); ctx.arc(cx1 + w * 0.11, -h - 0.6 * s, 1.1 * s, 0, TAU); ctx.fill();
      }
      var fh = 9 * s, fw = 7 * s;
      ctx.fillStyle = '#3a4254'; rr(ctx, -w * 0.34, -20 * s, fw, fh, 2.2 * s); ctx.fill(); ctx.strokeStyle = '#080c16'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#c23434'; ctx.fillRect(-w * 0.34 + 0.6 * s, -20 * s + 1.4 * s, fw - 1.2 * s, 2.2 * s);
      ctx.fillStyle = '#2d3548'; ctx.fillRect(-w * 0.34 + fw * 0.3, -20 * s - 1.8 * s, fw * 0.4, 2.2 * s);
      pipe(w * 0.42, -h * 0.55, w * 0.86, -h * 0.2, w * 0.72, -h * 1.25, 3.4 * s, '#1b2130');
      pipe(w * 0.42, -h * 0.55, w * 0.86, -h * 0.2, w * 0.72, -h * 1.25, 1.5 * s, '#8f9aaf');
    } else if (eng === 2) {
      /* Lv.2 트윈 터보 V4 */
      var w2 = 27 * s, h2 = 12.5 * s;
      ctx.fillStyle = '#1a2030'; rr(ctx, -w2 / 2 - 1.5 * s, -1.8 * s, w2 + 3 * s, 3.2 * s, 1.2 * s); ctx.fill();
      var g2 = ctx.createLinearGradient(0, -h2, 0, 0); g2.addColorStop(0, '#eef4ff'); g2.addColorStop(0.4, '#9aa9c0'); g2.addColorStop(1, '#39435a');
      ctx.fillStyle = g2; rr(ctx, -w2 / 2, -h2, w2, h2, 2.8 * s); ctx.fill(); ctx.strokeStyle = '#080c16'; ctx.lineWidth = 1.9; ctx.stroke();
      for (var v2 = 0; v2 < 2; v2++) {
        var vx = -w2 * 0.34 + v2 * w2 * 0.38;
        ctx.fillStyle = '#c9d4e6'; rr(ctx, vx, -h2 - 2.6 * s, w2 * 0.3, 3.4 * s, 1.4 * s); ctx.fill(); ctx.strokeStyle = '#080c16'; ctx.lineWidth = 1.3; ctx.stroke();
        ctx.fillStyle = 'rgba(14,20,34,.45)'; ctx.fillRect(vx + 1.4 * s, -h2 - 1.6 * s, w2 * 0.26, 1.1 * s);
      }
      for (var tb = 0; tb < 2; tb++) {
        var tx2 = tb ? w2 * 0.4 : -w2 * 0.42, ty2 = -h2 * 0.86, tr2 = 4.8 * s;
        ctx.fillStyle = '#4a556c'; ctx.beginPath(); ctx.arc(tx2, ty2, tr2, 0, TAU); ctx.fill(); ctx.strokeStyle = '#080c16'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = '#c9d4e6'; ctx.beginPath(); ctx.arc(tx2, ty2, tr2 * 0.5, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#161c2a'; ctx.beginPath(); ctx.arc(tx2, ty2, tr2 * 0.2, 0, TAU); ctx.fill();
        if (tb) pipe(tx2, ty2, tx2 + 6 * s, -h2 * 0.35, tx2 + 2.5 * s, ty2, 3.2 * s, '#2a3246');
        else pipe(tx2, ty2, tx2 - 6 * s, -h2 * 0.35, tx2 - 2.5 * s, ty2, 3.2 * s, '#2a3246');
      }
      ctx.fillStyle = '#2a3246'; rr(ctx, -4 * s, -24 * s, 8 * s, 5 * s, 1.6 * s); ctx.fill(); ctx.strokeStyle = '#080c16'; ctx.lineWidth = 1.4; ctx.stroke();
      pipe(-4 * s, -21.5 * s, -w2 * 0.16, -h2 - 2.2 * s, -6 * s, -21 * s, 3.0 * s, '#2a3246');
      pipe(4 * s, -21.5 * s, w2 * 0.2, -h2 - 2.2 * s, 6 * s, -21 * s, 3.0 * s, '#2a3246');
      ctx.fillStyle = '#9df3ff'; ctx.fillRect(-2.6 * s, -23.2 * s, 5.2 * s, 1.8 * s);
    } else if (eng === 3) {
      /* Lv.3 머슬 V8: 크롬 밸브 커버 · 배기 매니폴드 · 원형 공기청정기 */
      var w3 = 32 * s, h3 = 15 * s;
      ctx.fillStyle = '#1a2030'; rr(ctx, -w3 / 2 - 1.5 * s, -1.8 * s, w3 + 3 * s, 3.2 * s, 1.2 * s); ctx.fill();
      for (var mp = 0; mp < 4; mp++) {
        var mx3 = -w3 * 0.36 + mp * w3 * 0.24;
        if (mp % 2) pipe(mx3, -h3 * 0.42, mx3 + 3 * s, -h3 * 0.14, mx3 + 5 * s, -h3 * 0.3, 2.6 * s, '#1b2130');
        else pipe(mx3, -h3 * 0.42, mx3 - 3 * s, -h3 * 0.14, mx3 - 5 * s, -h3 * 0.3, 2.6 * s, '#1b2130');
      }
      var g3 = ctx.createLinearGradient(0, -h3, 0, 0); g3.addColorStop(0, '#d8353f'); g3.addColorStop(0.45, '#9c1f2b'); g3.addColorStop(1, '#3a0d14');
      ctx.fillStyle = g3; rr(ctx, -w3 / 2, -h3, w3, h3, 3 * s); ctx.fill(); ctx.strokeStyle = '#080c16'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(-w3 / 2 + 2 * s, -h3 + 1.6 * s, w3 - 4 * s, 1.8 * s);
      for (var vc = 0; vc < 2; vc++) {
        var vcx = -w3 * 0.36 + vc * w3 * 0.4;
        var cg3 = ctx.createLinearGradient(0, -h3 - 4 * s, 0, -h3);
        cg3.addColorStop(0, '#ffffff'); cg3.addColorStop(0.5, '#c9d6ea'); cg3.addColorStop(1, '#6b7a95');
        ctx.fillStyle = cg3; rr(ctx, vcx, -h3 - 3.6 * s, w3 * 0.32, 3.8 * s, 1.5 * s); ctx.fill(); ctx.strokeStyle = '#080c16'; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.fillStyle = 'rgba(14,20,34,.4)'; for (var rb3 = 0; rb3 < 3; rb3++) ctx.fillRect(vcx + (rb3 + 0.5) * w3 * 0.32 / 3 - 0.6 * s, -h3 - 2.6 * s, 1.2 * s, 1.8 * s);
      }
      var acx = 0, acy = -22.5 * s;
      var ag3 = ctx.createLinearGradient(0, acy - 5 * s, 0, acy + 4 * s);
      ag3.addColorStop(0, '#ffffff'); ag3.addColorStop(0.5, '#aab7cd'); ag3.addColorStop(1, '#3e4a60');
      ctx.fillStyle = ag3; ctx.beginPath(); ctx.ellipse(acx, acy, 8.5 * s, 5 * s, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#080c16'; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.fillStyle = '#d8353f'; ctx.beginPath(); ctx.ellipse(acx, acy - 1.6 * s, 3.2 * s, 1.5 * s, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#2a3246'; ctx.fillRect(-2.2 * s, -h3 - 0.6 * s, 4.4 * s, 6 * s); ctx.strokeStyle = '#080c16'; ctx.lineWidth = 1.3; ctx.strokeRect(-2.2 * s, -h3 - 0.6 * s, 4.4 * s, 6 * s);
      ctx.fillStyle = '#ffd23d'; ctx.beginPath(); ctx.moveTo(w3 * 0.38, -h3 * 0.72); ctx.lineTo(w3 * 0.46, -h3 * 0.72); ctx.lineTo(w3 * 0.41, -h3 * 0.5); ctx.lineTo(w3 * 0.47, -h3 * 0.5); ctx.lineTo(w3 * 0.36, -h3 * 0.26); ctx.lineTo(w3 * 0.4, -h3 * 0.46); ctx.lineTo(w3 * 0.34, -h3 * 0.46); ctx.closePath(); ctx.fill();
    } else if (eng === 4) {
      /* Lv.4 슈퍼차저 V10: 거대 블로워 + 나팔 인테이크 2개 + 벨트 풀리 */
      var w4 = 36 * s, h4 = 17 * s;
      ctx.fillStyle = '#1a2030'; rr(ctx, -w4 / 2 - 1.5 * s, -1.8 * s, w4 + 3 * s, 3.2 * s, 1.2 * s); ctx.fill();
      for (var mp4 = 0; mp4 < 4; mp4++) {
        var mx4 = -w4 * 0.38 + mp4 * w4 * 0.25;
        if (mp4 % 2) pipe(mx4, -h4 * 0.45, mx4 + 3 * s, -h4 * 0.14, mx4 + 5 * s, -h4 * 0.32, 2.8 * s, '#1b2130');
        else pipe(mx4, -h4 * 0.45, mx4 - 3 * s, -h4 * 0.14, mx4 - 5 * s, -h4 * 0.32, 2.8 * s, '#1b2130');
      }
      var g4 = ctx.createLinearGradient(0, -h4, 0, 0); g4.addColorStop(0, '#b7c4da'); g4.addColorStop(0.4, '#66748e'); g4.addColorStop(1, '#262f44');
      ctx.fillStyle = g4; rr(ctx, -w4 / 2, -h4, w4, h4, 3.2 * s); ctx.fill(); ctx.strokeStyle = '#080c16'; ctx.lineWidth = 2.1; ctx.stroke();
      ctx.save(); rr(ctx, -w4 / 2 + 1.5 * s, -h4 * 0.36, w4 - 3 * s, 2.6 * s, 1 * s); ctx.clip();
      ctx.fillStyle = '#e8b62a'; ctx.fillRect(-w4 / 2, -h4 * 0.36, w4, 2.6 * s);
      ctx.fillStyle = '#151a26'; for (var hz4 = -3; hz4 < 14; hz4++) { var hx4 = -w4 / 2 + hz4 * 4 * s; ctx.beginPath(); ctx.moveTo(hx4, -h4 * 0.36 + 2.6 * s); ctx.lineTo(hx4 + 2 * s, -h4 * 0.36 + 2.6 * s); ctx.lineTo(hx4 + 4.6 * s, -h4 * 0.36); ctx.lineTo(hx4 + 2.6 * s, -h4 * 0.36); ctx.closePath(); ctx.fill(); }
      ctx.restore();
      var bh4 = 11 * s, bw4 = 27 * s, by4 = -h4 - bh4;
      var bg4 = ctx.createLinearGradient(0, by4, 0, by4 + bh4); bg4.addColorStop(0, '#ffffff'); bg4.addColorStop(0.42, '#bccbe1'); bg4.addColorStop(1, '#39445c');
      ctx.fillStyle = bg4; rr(ctx, -bw4 / 2, by4, bw4, bh4, 3.6 * s); ctx.fill(); ctx.strokeStyle = '#080c16'; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.fillStyle = 'rgba(12,18,30,.6)'; for (var rb4 = 0; rb4 < 5; rb4++) ctx.fillRect(-bw4 * 0.38 + rb4 * bw4 * 0.19, by4 + 1.6 * s, 2.6 * s, bh4 - 3.2 * s);
      ctx.fillStyle = '#d8353f'; ctx.fillRect(-bw4 / 2 + 1.4 * s, by4 + bh4 * 0.42, bw4 - 2.8 * s, 2.4 * s);
      for (var st4 = 0; st4 < 2; st4++) {
        var sx4 = st4 ? 7.5 * s : -7.5 * s;
        ctx.fillStyle = '#1b2030'; ctx.beginPath(); ctx.moveTo(sx4 - 3.2 * s, by4); ctx.lineTo(sx4 - 5.2 * s, -36 * s); ctx.lineTo(sx4 + 5.2 * s, -36 * s); ctx.lineTo(sx4 + 3.2 * s, by4); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#080c16'; ctx.lineWidth = 1.7; ctx.stroke();
        ctx.fillStyle = '#c9d4e6'; ctx.beginPath(); ctx.ellipse(sx4, -36 * s, 5.2 * s, 1.8 * s, 0, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#0a0e18'; ctx.beginPath(); ctx.ellipse(sx4, -36 * s, 3.6 * s, 1.1 * s, 0, 0, TAU); ctx.fill();
      }
      ctx.fillStyle = '#ffd23d'; ctx.beginPath(); ctx.arc(w4 / 2 + 1.5 * s, -h4 * 0.55, 4.2 * s, 0, TAU); ctx.fill(); ctx.strokeStyle = '#080c16'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#161c2a'; ctx.beginPath(); ctx.arc(w4 / 2 + 1.5 * s, -h4 * 0.55, 1.4 * s, 0, TAU); ctx.fill();
      pipe(w4 / 2 + 1.5 * s, -h4 * 0.55, w4 * 0.36, -h4 - bh4 * 0.42, w4 * 0.52, -h4 * 0.9, 2.2 * s, '#141a28');
    } else if (eng === 5) {
      /* Lv.5 제트 터빈 X: 앞쪽 흡입 팬 + 주 터빈 배럴 + 뒤쪽 노즐 */
      var r5 = 10.5 * s, cy5 = -13.5 * s;
      ctx.fillStyle = '#1a2030'; rr(ctx, -25 * s, -1.8 * s, 48 * s, 3.2 * s, 1.2 * s); ctx.fill();
      ctx.fillStyle = '#2a3246'; ctx.fillRect(-14 * s, -4.5 * s, 5 * s, 5 * s); ctx.fillRect(9 * s, -4.5 * s, 5 * s, 5 * s);
      var ng5 = ctx.createLinearGradient(-27 * s, 0, -17 * s, 0); ng5.addColorStop(0, '#241d20'); ng5.addColorStop(0.55, '#5a4438'); ng5.addColorStop(1, '#8a6a4a');
      ctx.fillStyle = ng5; ctx.beginPath(); ctx.moveTo(-17 * s, cy5 - r5 * 0.72); ctx.lineTo(-27 * s, cy5 - r5 * 1.02); ctx.lineTo(-27 * s, cy5 + r5 * 1.02); ctx.lineTo(-17 * s, cy5 + r5 * 0.72); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#080c16'; ctx.lineWidth = 2; ctx.stroke();
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      var hg5 = ctx.createRadialGradient(-26 * s, cy5, 1, -26 * s, cy5, 9 * s);
      hg5.addColorStop(0, 'rgba(255,170,70,.7)'); hg5.addColorStop(1, 'rgba(255,110,40,0)');
      ctx.fillStyle = hg5; ctx.beginPath(); ctx.arc(-26 * s, cy5, 9 * s, 0, TAU); ctx.fill();
      ctx.restore();
      var tg5 = ctx.createLinearGradient(0, cy5 - r5, 0, cy5 + r5);
      tg5.addColorStop(0, '#ffffff'); tg5.addColorStop(0.3, '#aebcd4'); tg5.addColorStop(0.68, '#63718c'); tg5.addColorStop(1, '#252e44');
      ctx.fillStyle = tg5; rr(ctx, -18 * s, cy5 - r5, 40 * s, r5 * 2, r5 * 0.5); ctx.fill(); ctx.strokeStyle = '#080c16'; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.fillStyle = '#e8b62a'; ctx.fillRect(-13 * s, cy5 - r5 * 0.92, 3 * s, r5 * 1.84); ctx.fillRect(1 * s, cy5 - r5 * 0.92, 3 * s, r5 * 1.84);
      ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillRect(-11 * s, cy5 - r5 * 0.72, 24 * s, 2 * s);
      ctx.fillStyle = '#1b2233'; ctx.beginPath(); ctx.ellipse(22 * s, cy5, 5.2 * s, r5 * 1.14, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#080c16'; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.ellipse(22 * s, cy5, 4.2 * s, r5 * 1.0, 0, 0, TAU); ctx.clip();
      ctx.translate(22 * s, cy5);
      var fanT = t * 1.4;
      ctx.fillStyle = '#dfe8f7'; ctx.strokeStyle = '#1b2030'; ctx.lineWidth = 1;
      for (var fb5 = 0; fb5 < 7; fb5++) {
        var fa5 = fb5 * TAU / 7 + fanT;
        var fx5 = Math.cos(fa5) * 2.3 * s, fy5 = Math.sin(fa5) * r5 * 0.72;
        ctx.save(); ctx.translate(fx5, fy5); ctx.rotate(0.45 + fa5 * 0.5);
        ctx.beginPath(); ctx.ellipse(0, 0, 3.2 * s, 1.15 * s, 0.5, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      var ig5 = ctx.createRadialGradient(22 * s, cy5, 1, 22 * s, cy5, 9 * s);
      ig5.addColorStop(0, 'rgba(150,235,255,.5)'); ig5.addColorStop(1, 'rgba(120,200,255,0)');
      ctx.fillStyle = ig5; ctx.beginPath(); ctx.ellipse(22 * s, cy5, 5.5 * s, r5 * 1.1, 0, 0, TAU); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#ffd23d'; ctx.beginPath(); ctx.arc(22 * s, cy5, 1.6 * s, 0, TAU); ctx.fill();
      pipe(-10 * s, cy5 + r5 * 0.9, -16 * s, cy5 + r5 * 1.35, -13 * s, cy5 + r5 * 1.3, 2.6 * s, '#1b2130');
      pipe(8 * s, cy5 + r5 * 0.9, 4 * s, cy5 + r5 * 1.35, 6 * s, cy5 + r5 * 1.3, 2.6 * s, '#1b2130');
    }
    ctx.restore();
  }

  function drawGarageBodyMods(ctx, v, st, gc, t) {
    var p = (SAVE_OVERRIDE || save).parts || {};
    var by = v.axleY + 5, bt = by - v.bodyH, L = v.len / 2, s = v.shape;
    var eng = clamp(p.engine || 0, 0, 5);
    var isTiny = (s === 'bike' || s === 'scooter' || s === 'moto');
    /* 차체 장갑(Lv.1~5): 매드맥스식 두꺼운 철갑 외형 (보닛 엔진보다 아래에 깔리도록 먼저) */
    if ((p.armor || 0) > 0) drawArmorBody(ctx, v, p.armor, t);
    /* 보닛(후드) 위 노출형 엔진 */
    if (eng > 0 && !isTiny) drawHoodEngine(ctx, v, eng, t);
  }

  function drawGarageVehicle(ctx, cx, floorY, sc, st, t, overlay) {
    var v = st.v, k = v.base ? (v.scale || 1) : 1, av = v.base || v;
    var paintId = (SAVE_OVERRIDE || save).paint;
    var gc = garageCarFor(st, t);
    var bob = overlay ? Math.sin(t * 1.6) * 0.6 : 0;
    var bottomLocal = (av.axleY + av.restExt + av.wheelR) * k;
    var R = av.wheelR;
    var stA = k === 1 ? st : Object.assign({}, st, { v: av });
    ctx.save();
    ctx.translate(cx, floorY + bob - bottomLocal * sc);
    ctx.scale(sc * k, sc * k);
    drawVehicleWheels(ctx, av, paintId, gc, R, t);
    drawCarBody(ctx, av, paintId, stA, t, gc);
    drawGarageRearMods(ctx, av, stA, gc, t);
    drawGarageBodyMods(ctx, av, stA, gc, t);
    drawBoosterMods(ctx, av, stA, gc, t);
    drawExhaustMods(ctx, av, stA, gc, t);
    drawArmor3(ctx, av, stA, t, gc);
    drawDecalLayer(ctx, av);
    var oldAng = S.turretAng;
    S.turretAng = -0.12;
    drawWeapon(ctx, stA, gc, t);
    S.turretAng = oldAng;
    /* 헤드라이트: 동그란 후광 대신 렌즈 앞에서 전방(오른쪽)으로 비추는 빔 */
    var miniThumb = !!(ctx.canvas && ctx.canvas.width > 0 && ctx.canvas.width < 400);
    var beamMaxX = (ctx.canvas && ctx.canvas.width) ? (ctx.canvas.width - cx) / Math.max(0.01, sc * k) + 1 : null;
    drawHeadlightBeam(ctx, av, {
      len: av.len * (miniThumb ? 0.55 : 0.72),
      power: miniThumb ? 0.85 : 0.92,
      maxX: beamMaxX,
      spread: 0.2
    });
    ctx.restore();
  }

  /* 정비소 전시용: 차체가 축(axle) 원점에서 위/아래로 차지하는 픽셀 높이 (위 여백·리프트 폭 안에 맞춰 스케일 결정) */
  function vehicleDrawExtent(v) {
    var k = v.base ? (v.scale || 1) : 1;
    var av = v.base || v;
    var bottom = av.axleY + av.restExt + av.wheelR;
    var top = 46;
    switch (av.shape) {
      case 'bike': top = 33; break;
      case 'scooter': top = 43; break;
      case 'moto': top = 27; break;
      case 'compact': top = 50; break;
      case 'sedan': top = 48; break;
      case 'suv': top = 38; break;
      case 'muscle': top = 27; break;
      case 'super': top = 24; break;
      case 'pickup': top = 34; break;
      case 'truck': top = 70; break;
      case 'bigtruck': top = 89; break;
      case 'jeep': top = 36; break;
      case 'apc': top = 70; break;
      case 'tank': top = 74; break;
      case 'buggy': top = 50; break;
      case 'humvee': top = 44; break;
      case 'schoolbus': top = 50; break;
      case 'firetruck': top = 60; break;
      case 'miltruck': top = 42; break;
      case 'mlrs': top = 64; break;
      case 'supertank': top = 56; break;
    }
    return { top: top * k, bottom: bottom * k };
  }

  function drawGarageScene(ctx, t) {
    var pvG = previewSave();   /* zr15: 미보유 아이템 미리보기 중이면 그 아이템을 장착한 프리뷰 세이브로 그린다 */
    SAVE_OVERRIDE = pvG;
    var st = pvG ? getStats(pvG) : getStats();
    var v = st.v;
    var overlay = garageOverlayMode();
    var floorY = overlay ? 282 : 450;   /* 바퀴가 닿는 리프트 높이 (데스크톱은 하단 시트가 아래를 덮는다) */
    var cx = 480;
    var targetW = overlay ? 330 : 470;
    /* 운송수단(사람 없음)이 위·아래 여백과 리프트 기둥 사이에 알맞게 들어오도록 폭·높이·리프트 폭을 함께 맞춘다 */
    var ext = vehicleDrawExtent(v);
    var bvG = v.base || v, kG = v.base ? (v.scale || 1) : 1;
    var exLvG = (pvG && pvG.parts && pvG.parts.exhaust) || (save.parts && save.parts.exhaust) || 0;
    if (exLvG >= 3) {
      var sMulG = clamp(bvG.len / 170, 0.72, 1.45);
      var stackHG = (exLvG >= 5 ? 30 : exLvG >= 4 ? 26 : 18) * sMulG + 10;
      ext.top = Math.max(ext.top, ((bvG.bodyH - (bvG.axleY + 5)) + stackHG) * kG);
    }
    var arLvG = ((pvG && pvG.parts ? pvG.parts : save.parts) || {}).armor || 0;
    if (arLvG > 0 && !ART_MOTOS[bvG.shape]) ext.top = Math.max(ext.top, (-roofYOfArt(bvG) + armorRoofExtra(arLvG)) * kG);
    var topGap = overlay ? 34 : 28;
    var liftHalf = 188;
    var scW = targetW / v.len;
    var scH = (floorY - topGap) / Math.max(1, ext.top + ext.bottom);
    var scLift = liftHalf / Math.max(1, v.wb * 0.5 + v.wheelR + 10);
    var sc = clamp(Math.min(scW, scH, scLift), 1.0, 3.4);

    /* ── 벽 ── */
    var wg = ctx.createLinearGradient(0, 0, 0, 360);
    wg.addColorStop(0, '#1a2332'); wg.addColorStop(0.55, '#2a3549'); wg.addColorStop(1, '#39455b');
    ctx.fillStyle = wg; ctx.fillRect(0, 0, W, H);
    /* 거친 콘크리트 얼룩·금 간 자국 */
    ctx.fillStyle = 'rgba(0,0,0,.16)';
    for (var cp = 0; cp < 14; cp++) { var cpx = hash1(cp * 3.1 + 1) * W, cpy = 20 + hash1(cp * 5.3 + 2) * (floorY - 60); ctx.beginPath(); ctx.ellipse(cpx, cpy, 30 + hash1(cp * 7.7) * 60, 10 + hash1(cp *2.9) * 26, 0, 0, TAU); ctx.fill(); }
    ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = 1.6;
    for (var cr = 0; cr < 5; cr++) { var cxx = 120 + cr * 190, cyy = 30 + hash1(cr * 4.4) * 60; ctx.beginPath(); ctx.moveTo(cxx, cyy); for (var cs = 1; cs <= 5; cs++) ctx.lineTo(cxx + cs * 13 + (hash1(cr * 9 + cs) - 0.5) * 14, cyy + cs * 16); ctx.stroke(); }
    /* 중앙 녹슨 철제 셔터 (차량 뒤) */
    var shX = cx - 190, shW = 380, shH = Math.max(120, floorY - 46);
    ctx.fillStyle = '#2a3142'; ctx.fillRect(shX, 12, shW, shH);
    for (var sl2 = 0; sl2 < shH; sl2 += 12) {
      ctx.fillStyle = (Math.floor(sl2 / 12) % 2 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.22)'); ctx.fillRect(shX, 12 + sl2, shW, 6);
      ctx.fillStyle = 'rgba(120,64,26,.22)'; ctx.fillRect(shX + hash1(sl2 * 1.3) * 140, 12 + sl2, 60 + hash1(sl2 * 2.7) * 120, 3);
    }
    ctx.strokeStyle = '#0c101c'; ctx.lineWidth = 3; ctx.strokeRect(shX, 12, shW, shH);
    ctx.fillStyle = '#e8b62a'; for (var hz = 0; hz < 5; hz++) { ctx.fillRect(shX + 22 + hz * 72, 20, 36, 6); }
    /* 천장에서 내려온 사슬 */
    for (var ch = 0; ch < 2; ch++) {
      var chx = ch ? cx + 176 : cx - 176, chLen = 58 + ch * 22;
      ctx.strokeStyle = '#59657c'; ctx.lineWidth = 2.2; ctx.setLineDash([5, 3]);
      ctx.beginPath(); ctx.moveTo(chx, 0); ctx.lineTo(chx, chLen); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#8f99ad'; ctx.beginPath(); ctx.arc(chx, chLen + 4, 5, 0, TAU); ctx.fill(); ctx.strokeStyle = '#0c101c'; ctx.lineWidth = 1.4; ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(0,0,0,.22)'; ctx.lineWidth = 2;
    for (var px = 60; px < W; px += 80) { ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, floorY + 46); ctx.stroke(); }
    ctx.fillStyle = '#222b3c'; ctx.fillRect(0, floorY - 30, W, 76);
    ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.fillRect(0, floorY - 30, W, 4);

    /* ── 바닥 ── */
    var fg = ctx.createLinearGradient(0, floorY + 40, 0, H);
    fg.addColorStop(0, '#404859'); fg.addColorStop(1, '#202632');
    ctx.fillStyle = fg; ctx.fillRect(0, floorY + 40, W, H - floorY - 40);
    for (var hx2 = -20; hx2 < W + 20; hx2 += 34) {
      ctx.fillStyle = (Math.floor((hx2 + 20) / 34) % 2 === 0) ? '#e8b62a' : '#1b1f2b';
      ctx.beginPath(); ctx.moveTo(hx2, floorY + 40); ctx.lineTo(hx2 + 20, floorY + 40); ctx.lineTo(hx2 + 8, floorY + 58); ctx.lineTo(hx2 - 12, floorY + 58); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(0, floorY + 58, W, 2);
    ctx.strokeStyle = 'rgba(0,0,0,.2)'; ctx.lineWidth = 2;
    for (var fx2 = 120; fx2 < W; fx2 += 160) { ctx.beginPath(); ctx.moveTo(fx2, floorY + 58); ctx.lineTo(fx2 - 30, H); ctx.stroke(); }

    /* ── 공구 페그보드 (왼쪽 벽) ── */
    ctx.fillStyle = '#4a3c2c'; rr(ctx, 34, 34, 250, 150, 8); ctx.fill();
    ctx.strokeStyle = '#1c1610'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    for (var gy2 = 48; gy2 < 176; gy2 += 14) for (var gx2 = 46; gx2 < 276; gx2 += 14) { ctx.beginPath(); ctx.arc(gx2, gy2, 1.4, 0, TAU); ctx.fill(); }
    // 렌치
    ctx.strokeStyle = '#c9d2e0'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(70, 58); ctx.lineTo(70, 120); ctx.stroke();
    ctx.beginPath(); ctx.arc(70, 54, 9, 0.5, Math.PI * 1.55); ctx.stroke();
    // 망치
    ctx.fillStyle = '#8f5a2e'; ctx.fillRect(100, 62, 7, 60);
    ctx.fillStyle = '#c9d2e0'; rr(ctx, 88, 54, 32, 14, 3); ctx.fill();
    // 톱
    ctx.fillStyle = '#b9c4d4'; ctx.beginPath(); ctx.moveTo(150, 62); ctx.lineTo(226, 50); ctx.lineTo(222, 72); ctx.lineTo(152, 82); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#2b364a'; ctx.lineWidth = 2;
    for (var sw = 0; sw < 8; sw++) { ctx.beginPath(); ctx.moveTo(158 + sw * 8, 81 - sw * 1.2); ctx.lineTo(160 + sw * 8, 89 - sw * 1.2); ctx.stroke(); }
    // 드라이버 2개
    ctx.strokeStyle = '#e8b62a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(244, 92); ctx.lineTo(244, 126); ctx.stroke();
    ctx.strokeStyle = '#c9d2e0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(244, 126); ctx.lineTo(244, 146); ctx.stroke();
    ctx.strokeStyle = '#dc5a5a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(262, 96); ctx.lineTo(262, 126); ctx.stroke();
    ctx.strokeStyle = '#c9d2e0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(262, 126); ctx.lineTo(262, 144); ctx.stroke();
    // 작업장 표지판
    ctx.fillStyle = '#141b2a'; rr(ctx, 34, 190, 250, 26, 6); ctx.fill();
    ctx.strokeStyle = '#e8b62a'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffe27a'; ctx.font = '900 13px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('🔧 DONG-GU GARAGE · 정비소', 159, 204);

    /* ── 선반 & 페인트통 (오른쪽 벽) ── */
    ctx.fillStyle = '#4a3c2c'; ctx.fillRect(660, 118, 250, 8); ctx.fillRect(660, 60, 250, 8);
    ctx.fillStyle = '#2f271d'; ctx.fillRect(672, 126, 8, 36); ctx.fillRect(890, 126, 8, 36); ctx.fillRect(672, 68, 8, 50); ctx.fillRect(890, 68, 8, 50);
    var canCols = ['#df3a3a', '#2f7cf6', '#f2bd2a', '#5d6d3b', '#b7c2d1', '#a66bff'];
    for (var ci = 0; ci < 6; ci++) {
      var ccx = 686 + ci * 36;
      ctx.fillStyle = canCols[ci]; rr(ctx, ccx, 36, 22, 24, 3); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(ccx + 3, 40, 4, 16);
      ctx.fillStyle = '#20263a'; ctx.fillRect(ccx + 5, 31, 12, 5);
    }
    for (var bi3 = 0; bi3 < 5; bi3++) {
      var bx3 = 690 + bi3 * 44;
      ctx.fillStyle = bi3 % 2 ? '#c23434' : '#2a6ac9'; rr(ctx, bx3, 98, 16, 20, 4); ctx.fill();
      ctx.fillStyle = '#20263a'; ctx.fillRect(bx3 + 5, 92, 6, 7);
    }
    ctx.fillStyle = '#a67c4a'; rr(ctx, 856, 92, 40, 26, 2); ctx.fill(); ctx.strokeStyle = '#5c4020'; ctx.lineWidth = 2; ctx.stroke();

    /* ── 타이어 더미 ── */
    var tireY = floorY + 10;
    for (var ti = 0; ti < 3; ti++) {
      var ty2 = tireY - ti * 15, tx2 = 86 + (ti % 2) * 4;
      ctx.fillStyle = '#14161f'; ctx.beginPath(); ctx.ellipse(tx2, ty2, 34, 13, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#05060c'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#2e3446'; ctx.beginPath(); ctx.ellipse(tx2, ty2 - 2, 16, 6, 0, 0, TAU); ctx.fill();
    }
    for (var tj = 0; tj < 2; tj++) {
      var ty3 = tireY - tj * 15, tx3 = 880;
      ctx.fillStyle = '#14161f'; ctx.beginPath(); ctx.ellipse(tx3, ty3, 32, 12, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#05060c'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#2e3446'; ctx.beginPath(); ctx.ellipse(tx3, ty3 - 2, 14, 5.5, 0, 0, TAU); ctx.fill();
    }

    /* ── 작업등 2개 + 빛줄기 ── */
    for (var li = 0; li < 2; li++) {
      var lx2 = li === 0 ? 250 : 710;
      ctx.strokeStyle = '#0f1420'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(lx2, 0); ctx.lineTo(lx2, 24); ctx.stroke();
      ctx.fillStyle = '#20263a'; ctx.beginPath(); ctx.moveTo(lx2 - 12, 24); ctx.lineTo(lx2 + 12, 24); ctx.lineTo(lx2 + 24, 44); ctx.lineTo(lx2 - 24, 44); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.ellipse(lx2, 44, 20, 5, 0, 0, TAU); ctx.fill();
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      var lg = ctx.createLinearGradient(0, 44, 0, floorY + 60);
      lg.addColorStop(0, 'rgba(255,238,170,.28)'); lg.addColorStop(1, 'rgba(255,238,170,0)');
      ctx.fillStyle = lg;
      var innerX = lx2 < W / 2 ? 190 : -130, outerX = lx2 < W / 2 ? -80 : 130;
      ctx.beginPath(); ctx.moveTo(lx2 - 20, 44); ctx.lineTo(lx2 + 20, 44); ctx.lineTo(lx2 + innerX, floorY + 62); ctx.lineTo(lx2 + outerX, floorY + 62); ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    /* ── 리프트 기둥 ── */
    var postL = cx - 210, postR = cx + 210;
    [postL, postR].forEach(function (px2) {
      var pg2 = ctx.createLinearGradient(px2 - 11, 0, px2 + 11, 0);
      pg2.addColorStop(0, '#59657c'); pg2.addColorStop(0.5, '#98a6bd'); pg2.addColorStop(1, '#3d475b');
      ctx.fillStyle = pg2; rr(ctx, px2 - 11, 70, 22, floorY + 52 - 70, 4); ctx.fill();
      ctx.strokeStyle = '#0c101c'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#e8b62a'; ctx.fillRect(px2 - 11, floorY - 24, 22, 10);
      ctx.fillStyle = '#1b1f2b'; for (var hh = 0; hh < 3; hh++) ctx.fillRect(px2 - 11 + hh * 8, floorY - 24, 4, 10);
      ctx.fillStyle = '#7b8699'; rr(ctx, px2 < cx ? px2 + 11 : px2 - 62, floorY + 4, 51, 9, 3); ctx.fill();
      ctx.strokeStyle = '#0c101c'; ctx.lineWidth = 1.6; ctx.stroke();
    });

    /* ── 차량 발밑 조명 풀 ── */
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    var pool = ctx.createRadialGradient(cx, floorY + 6, 20, cx, floorY + 6, 260);
    pool.addColorStop(0, 'rgba(255,240,190,.26)'); pool.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = pool; ctx.beginPath(); ctx.ellipse(cx, floorY + 2, 260, 54, 0, 0, TAU); ctx.fill();
    ctx.restore();

    /* ── 리프트 플랫폼 ── */
    var carHalf = (v.wb * 0.5 + v.wheelR + 10) * sc;
    var platW = clamp(carHalf * 2 + 24, 150, 470);
    var platG = ctx.createLinearGradient(0, floorY - 2, 0, floorY + 12);
    platG.addColorStop(0, '#a4b0c4'); platG.addColorStop(0.5, '#6c788e'); platG.addColorStop(1, '#3b4558');
    ctx.fillStyle = platG; rr(ctx, cx - platW / 2, floorY - 3, platW, 14, 4); ctx.fill();
    ctx.strokeStyle = '#0c101c'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#e8b62a'; ctx.fillRect(cx - platW / 2 + 6, floorY + 2, 26, 5); ctx.fillRect(cx + platW / 2 - 32, floorY + 2, 26, 5);

    /* ── 차량 그림자 ── */
    ctx.fillStyle = 'rgba(0,0,0,.42)';
    ctx.beginPath(); ctx.ellipse(cx, floorY - 2, Math.max(60, v.len * 0.5 * sc), 9, 0, 0, TAU); ctx.fill();

    /* ── 현재 내 차량 크게 전시 ── */
    drawGarageVehicle(ctx, cx, floorY, sc, st, t, overlay);

    /* 상단 살짝 어두운 비네트 */
    var vg2 = ctx.createLinearGradient(0, 0, 0, 90);
    vg2.addColorStop(0, 'rgba(4,6,14,.4)'); vg2.addColorStop(1, 'rgba(4,6,14,0)');
    ctx.fillStyle = vg2; ctx.fillRect(0, 0, W, 90);
    /* 작업등 스포트라이트 바깥 어두운 가장자리 비네트 */
    var vgR = ctx.createRadialGradient(cx, floorY - 80, 130, cx, floorY - 80, 560);
    vgR.addColorStop(0, 'rgba(0,0,0,0)'); vgR.addColorStop(1, 'rgba(4,6,14,.5)');
    ctx.fillStyle = vgR; ctx.fillRect(0, 0, W, Math.min(H, floorY + 70));
    SAVE_OVERRIDE = null;
  }

  /* ── 카드용 캔버스 썸네일: 실제 차량·부품·무기 렌더 함수를 그대로 재활용 ── */
  function thumbHtml(kind, id, tier) {
    return '<canvas class="zr-thumb" data-tk="' + kind + '" data-ti="' + id + '"' + (tier == null ? '' : ' data-tt="' + tier + '"') + ' width="224" height="104" aria-hidden="true"></canvas>';
  }
  function paintThumbs() {
    if (!els.tabbody) return;
    var list = els.tabbody.querySelectorAll('canvas.zr-thumb');
    for (var i = 0; i < list.length; i++) {
      var cv = list[i];
      var ctx = cv.getContext('2d');
      if (!ctx) continue;
      var w = cv.width, h = cv.height;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, w, h);
      var kind = cv.getAttribute('data-tk'), id = cv.getAttribute('data-ti');
      var tt = cv.getAttribute('data-tt');
      tt = tt === null ? null : Number(tt);
      try {
        if (kind === 'car') drawCarThumb(ctx, w, h, id);
        else if (kind === 'weapon') drawWeaponThumb(ctx, w, h, id);
        else if (kind === 'paint' || kind === 'decal') drawLiveryThumb(ctx, w, h, kind, id);
        else drawPartThumb(ctx, w, h, kind, id, tt);
      } catch (e) { /* 썸네일 하나 실패해도 패널 동작에는 영향 없음 */ }
    }
  }
  function thumbRadialBg(ctx, w, h) {
    var rg = ctx.createRadialGradient(w / 2, h * 0.5, 6, w / 2, h * 0.5, w * 0.62);
    rg.addColorStop(0, 'rgba(255,255,255,.55)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = rg; ctx.fillRect(0, 0, w, h);
  }
  function drawCarThumb(ctx, w, h, id) {
    var pv = { car: id, owned: save.owned, parts: save.parts, armorParts: save.armorParts, weapon: save.weapon, weapons: save.weapons, paint: save.paint, decal: save.decal };
    drawCarThumbWith(ctx, w, h, id, pv);
  }
  function drawLiveryThumb(ctx, w, h, kind, id) {
    /* 상점 카드 썸네일은 장갑·부품을 벗긴 깔끔한 차체에 색·문양만 입혀 선명하게 보여준다 */
    var pv = { car: save.car, owned: save.owned, parts: { engine: 0, gearbox: 0, wheels: 0, boost: 0, fuel: 0, exhaust: 0, armor: 0 }, armorParts: { front: 0, side: 0, rear: 0 }, weapon: save.weapon, weapons: save.weapons, paint: kind === 'paint' ? id : save.paint, decal: kind === 'decal' ? id : save.decal };
    drawCarThumbWith(ctx, w, h, save.car, pv);
  }
  function drawCarThumbWith(ctx, w, h, id, pv) {
    var base = VEHICLES[id]; if (!base) return;
    thumbRadialBg(ctx, w, h);
    var st = getStats(pv);
    var ve = st.v, k = ve.base ? (ve.scale || 1) : 1, av = ve.base || ve;
    var ext = vehicleDrawExtent(ve);
    var topH = ext.top;
    var exLv = (pv.parts && pv.parts.exhaust) || 0;
    if (exLv >= 3) { var sMul = clamp(av.len / 170, 0.72, 1.45); topH = Math.max(topH, ((av.bodyH - (av.axleY + 5)) + (exLv >= 5 ? 30 : exLv >= 4 ? 26 : 18) * sMul + 8) * k); }
    var arLvT = (pv.parts && pv.parts.armor) || 0;
    if (arLvT > 0 && !ART_MOTOS[av.shape]) topH = Math.max(topH, (-roofYOfArt(av) + armorRoofExtra(arLvT)) * k);
    var totalH = topH + ext.bottom;
    var sc = Math.min((w * 0.86) / ve.len, (h * 0.84) / totalH);
    var floorY = h * 0.5 + (totalH * sc) * 0.5 + 1;
    ctx.fillStyle = 'rgba(22,33,60,.26)'; ctx.beginPath(); ctx.ellipse(w / 2, floorY, Math.max(20, ve.len * 0.46 * sc), 5, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(22,33,60,.16)'; ctx.fillRect(w * 0.08, floorY - 1, w * 0.84, 1.6);
    SAVE_OVERRIDE = pv;
    try { drawGarageVehicle(ctx, w / 2, floorY, sc, st, 0.6, true); } finally { SAVE_OVERRIDE = null; }
  }
  function drawPartThumb(ctx, w, h, kind, id, tier) {
    var t = clamp(tier == null ? 0 : tier, 0, PART_MAX);
    var v = VEHICLES.jeep;
    thumbRadialBg(ctx, w, h);
    var parts = { engine: 0, gearbox: 0, wheels: 0, boost: 0, fuel: 0, exhaust: 0, armor: 0 };
    var armorParts = { front: 0, side: 0, rear: 0 };
    var isArmorSide = (kind === 'armor');
    var cat = id;
    var focus = { x: 0, y: -10 }, zoom = 1.9;
    if (cat === 'engine') { parts.engine = t; focus = { x: v.len * 0.26, y: (v.axleY + 5 - v.bodyH) + v.bodyH * 0.14 - 10 }; zoom = 2.7; }
    else if (cat === 'gearbox') { parts.gearbox = t; focus = { x: -v.len * 0.26, y: v.axleY + 5 - 7 }; zoom = 2.6; }
    else if (cat === 'wheels') { parts.wheels = t; focus = { x: t >= 5 ? 0 : v.wb / 2, y: v.axleY + v.restExt - (t >= 5 ? 2 : 0) }; zoom = t >= 5 ? 1.55 : 1.85; }
    else if (cat === 'boost') { parts.boost = t; focus = { x: -v.len * 0.5 - 16, y: v.axleY + 5 - 17 }; zoom = 1.9; }
    else if (cat === 'fuel') { parts.fuel = t; focus = { x: -v.len * 0.5 + 12, y: (v.axleY + 5 - v.bodyH) + 12 }; zoom = 2.15; }
    else if (cat === 'exhaust') { parts.exhaust = t; focus = { x: -v.len * 0.55, y: v.axleY + 5 - 14 }; zoom = 1.8; }
    else if (cat === 'armor') { parts.armor = t; focus = { x: 12, y: -6 }; zoom = 0.98; }
    else if (cat === 'front') { armorParts.front = t; focus = { x: v.len * 0.5 + 8, y: (v.axleY + 5 - v.bodyH) * 0.55 }; zoom = 1.8; }
    else if (cat === 'side') { armorParts.side = t; focus = { x: -2, y: (v.axleY + 5 - v.bodyH) * 0.55 }; zoom = 1.65; }
    else if (cat === 'rear') { armorParts.rear = t; focus = { x: -v.len * 0.5 - 8, y: (v.axleY + 5 - v.bodyH) * 0.55 }; zoom = 1.8; }
    var pvo = { car: 'jeep', owned: ['jeep'], parts: parts, armorParts: armorParts, weapon: null, weapons: save.weapons, paint: 'ghost', decal: 'none' };
    var st = getStats(pvo);
    var gc = garageCarFor(st, 0.7);
    var bottomLocal = v.axleY + v.restExt + v.wheelR;
    var k = zoom * (w / 224);
    SAVE_OVERRIDE = pvo;
    try {
      ctx.save();
      ctx.translate(w / 2, h / 2 + 6);
      ctx.scale(k, k);
      ctx.translate(-focus.x, -focus.y);
      ctx.fillStyle = 'rgba(22,33,60,.16)'; ctx.fillRect(-110, bottomLocal - 2, 220, 2.4);
      ctx.save(); ctx.globalAlpha = 0.82;
      drawVehicleWheels(ctx, v, 'ghost', gc, v.wheelR, 0.7);
      drawCarBodyShape(ctx, v, 'ghost', st, 0.7, gc);
      ctx.restore();
      drawGarageRearMods(ctx, v, st, gc, 0.7);
      drawGarageBodyMods(ctx, v, st, gc, 0.7);
      drawBoosterMods(ctx, v, st, gc, 0.7);
      if (cat === 'exhaust') drawExhaustMods(ctx, v, st, gc, 0.7);
      if (isArmorSide) drawArmor3(ctx, v, st, 0.7, gc);
      ctx.restore();
    } finally { SAVE_OVERRIDE = null; }
  }
  function drawWeaponThumb(ctx, w, h, id) {
    var wdef = WEAPONS[id]; if (!wdef) return;
    var v = VEHICLES.jeep;
    thumbRadialBg(ctx, w, h);
    var lvl = (save.weapons[id] && save.weapons[id].lvl) || 1;
    var pvo = { car: 'jeep', owned: ['jeep'], parts: { engine: 0, gearbox: 0, wheels: 0, boost: 0, fuel: 0, exhaust: 0, armor: 0 }, armorParts: { front: 0, side: 0, rear: 0 }, weapon: id, weapons: Object.assign({}, save.weapons), paint: 'ghost' };
    pvo.weapons[id] = { owned: true, lvl: lvl };
    var st = getStats(pvo);
    var gc = garageCarFor(st, 0.7);
    var m = weaponMount(v);
    var focus = { x: 14, y: m.y - 6 }, zoom = 1.9;
    if (wdef.kind === 'melee') {
      /* 범퍼 배시: 차 앞 범퍼 부착물이 프레임 가운데를 채우도록 다른 무기 썸네일과 균형을 맞춘다 */
      var gB = bumperGeomArt(v), cyB = (gB.top + gB.bot) / 2;
      focus = { x: gB.bx + 3, y: cyB + 2 }; zoom = 2.6;
    }
    var bottomLocal = v.axleY + v.restExt + v.wheelR;
    var k = zoom * (w / 224);
    SAVE_OVERRIDE = pvo;
    try {
      ctx.save();
      ctx.translate(w / 2, h / 2 + 4);
      ctx.scale(k, k);
      ctx.translate(-focus.x, -focus.y);
      ctx.fillStyle = 'rgba(22,33,60,.16)'; ctx.fillRect(-110, bottomLocal - 2, 220, 2.4);
      ctx.save(); ctx.globalAlpha = 0.82;
      drawVehicleWheels(ctx, v, 'ghost', gc, v.wheelR, 0.7);
      drawCarBodyShape(ctx, v, 'ghost', st, 0.7, gc);
      ctx.restore();
      var oldAng = S.turretAng;
      S.turretAng = -0.08;
      drawWeapon(ctx, st, gc, 0.7);
      S.turretAng = oldAng;
      ctx.restore();
    } finally { SAVE_OVERRIDE = null; }
  }

  function drawLaserBeam(ctx, t) {
    var b = S.laserBeam;
    if (!b) return;
    var flick = 0.8 + 0.2 * Math.sin(t * 62);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.globalCompositeOperation = 'lighter';
    /* 광선: 붉은 외곽 블룸 → 진홍 → 백색-핑크 심 (화면을 가리지 않도록 가늘게) */
    ctx.strokeStyle = 'rgba(255,45,85,' + (0.16 * flick).toFixed(2) + ')'; ctx.lineWidth = 20;
    ctx.beginPath(); ctx.moveTo(b.x0, b.y0); ctx.lineTo(b.x1, b.y1); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,80,120,' + (0.4 * flick).toFixed(2) + ')'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(b.x0, b.y0); ctx.lineTo(b.x1, b.y1); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,205,225,' + (0.92 * flick).toFixed(2) + ')'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(b.x0, b.y0); ctx.lineTo(b.x1, b.y1); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.98 * flick).toFixed(2) + ')'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(b.x0, b.y0); ctx.lineTo(b.x1, b.y1); ctx.stroke();
    /* 시안빛 간섭 링 (살짝) */
    ctx.strokeStyle = 'rgba(110,235,255,' + (0.22 * flick).toFixed(2) + ')'; ctx.lineWidth = 1.4;
    ctx.setLineDash([7, 13]); ctx.lineDashOffset = -t * 120;
    ctx.beginPath(); ctx.moveTo(b.x0, b.y0); ctx.lineTo(b.x1, b.y1); ctx.stroke();
    ctx.setLineDash([]);
    /* zr12: 코어 광선 그라데이션 + 펄스 마디 + 임팩트 플레어 */
    var lg = ctx.createLinearGradient(b.x0, b.y0, b.x1, b.y1);
    lg.addColorStop(0, 'rgba(255,255,255,.98)');
    lg.addColorStop(0.35, 'rgba(255,220,235,' + (0.90 * flick).toFixed(2) + ')');
    lg.addColorStop(1, 'rgba(255,140,170,' + (0.75 * flick).toFixed(2) + ')');
    ctx.strokeStyle = lg; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(b.x0, b.y0); ctx.lineTo(b.x1, b.y1); ctx.stroke();
    var blen = Math.hypot(b.x1 - b.x0, b.y1 - b.y0);
    var segN = Math.max(2, Math.floor(blen / 46));
    var bnx = -(b.y1 - b.y0), bny = (b.x1 - b.x0), bnl = Math.hypot(bnx, bny) || 1;
    for (var li = 1; li < segN; li++) {
      var lu = ((li / segN) + (t * 1.7) % 1) % 1;
      var pxx = b.x0 + (b.x1 - b.x0) * lu, pyy = b.y0 + (b.y1 - b.y0) * lu;
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.55 * flick).toFixed(2) + ')'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(pxx - bnx / bnl * 4.5, pyy - bny / bnl * 4.5); ctx.lineTo(pxx + bnx / bnl * 4.5, pyy + bny / bnl * 4.5); ctx.stroke();
    }
    if (b.hit) {
      var hfl = 0.75 + 0.25 * Math.sin(t * 40);
      ctx.strokeStyle = 'rgba(255,220,235,' + (0.8 * hfl).toFixed(2) + ')'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(b.x1 - 15, b.y1); ctx.lineTo(b.x1 + 15, b.y1); ctx.moveTo(b.x1, b.y1 - 15); ctx.lineTo(b.x1, b.y1 + 15); ctx.stroke();
    }
    /* 발사구 글로우 */
    var og = ctx.createRadialGradient(b.x0, b.y0, 1, b.x0, b.y0, 15);
    og.addColorStop(0, 'rgba(255,245,250,.95)'); og.addColorStop(0.35, 'rgba(255,90,130,.6)'); og.addColorStop(1, 'rgba(255,60,100,0)');
    ctx.fillStyle = og; ctx.beginPath(); ctx.arc(b.x0, b.y0, 15, 0, TAU); ctx.fill();
    /* 명중점 글로우 */
    var eg = ctx.createRadialGradient(b.x1, b.y1, 1, b.x1, b.y1, b.hit ? 16 : 9);
    eg.addColorStop(0, 'rgba(255,245,250,.9)'); eg.addColorStop(0.4, 'rgba(255,100,140,.5)'); eg.addColorStop(1, 'rgba(255,60,100,0)');
    ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(b.x1, b.y1, b.hit ? 16 : 9, 0, TAU); ctx.fill();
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
          ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, 1.2);
          ctx.strokeStyle = 'rgba(8,10,18,.78)'; ctx.lineWidth = 1; ctx.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.restore();
          break;
        case 'flash':
          var fr = p.size * (0.6 + age * 1.1);
          var fgd = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, fr);
          fgd.addColorStop(0, 'rgba(255,252,230,' + (0.9 * k).toFixed(2) + ')');
          fgd.addColorStop(0.4, 'rgba(255,210,120,' + (0.55 * k).toFixed(2) + ')');
          fgd.addColorStop(1, 'rgba(255,120,40,0)');
          ctx.fillStyle = fgd; ctx.beginPath(); ctx.arc(p.x, p.y, fr, 0, TAU); ctx.fill();
          break;
        case 'ember':
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = p.color; ctx.globalAlpha = clamp(k * 1.3, 0, 1);
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.5 + k * 0.7), 0, TAU); ctx.fill();
          ctx.restore();
          break;
        case 'muzzle':
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0);
          var mk = clamp(p.life / p.maxLife, 0, 1);
          ctx.globalCompositeOperation = 'lighter';
          var ms = p.size * (0.6 + (1 - mk) * 0.8);
          ctx.fillStyle = 'rgba(255,244,200,' + (0.95 * mk).toFixed(2) + ')';
          ctx.beginPath();
          ctx.moveTo(ms, 0); ctx.lineTo(ms * 0.22, ms * 0.20); ctx.lineTo(0, ms * 0.34); ctx.lineTo(-ms * 0.25, 0);
          ctx.lineTo(0, -ms * 0.34); ctx.lineTo(ms * 0.22, -ms * 0.20); ctx.closePath(); ctx.fill();
          ctx.fillStyle = 'rgba(255,190,90,' + (0.7 * mk).toFixed(2) + ')';
          ctx.beginPath(); ctx.arc(0, 0, ms * 0.36, 0, TAU); ctx.fill();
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
    if (st && st.weapon && c.ammo != null && c.ammo >= 0) {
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
    } else if (st && st.weapon && st.weapon.kind === 'melee') {
      var ay2 = 36, ah2 = 14;
      ctx.fillStyle = 'rgba(6,9,24,.66)'; rr(ctx, x - 2, ay2 - 2, w + 4, ah2 + 4, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(200,225,255,.55)'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = '#eaf3ff'; ctx.font = '900 9.5px ' + FONT; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText('🔪 ' + st.weapon.name + '  ∞ (탄약 무한 · 근접)', x + 7, ay2 + ah2 / 2 + 0.6);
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
    /* zr12: 콤보 표시 */
    if (S.combo >= 2 && S.comboT > 0) {
      var cp = clamp(S.comboT / 2.4, 0, 1);
      var csz = 16 + Math.min(10, S.combo * 0.7) + (S.comboPop || 0) * 5;
      ctx.save();
      ctx.globalAlpha = clamp(cp * 3, 0, 1);
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      ctx.font = '900 ' + csz.toFixed(1) + 'px ' + FONT;
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(6,8,20,.85)';
      ctx.strokeText('COMBO x' + S.combo, W - 22, 90);
      ctx.fillStyle = S.combo >= 10 ? '#ff9a5c' : '#ffe27a';
      ctx.fillText('COMBO x' + S.combo, W - 22, 90);
      ctx.fillStyle = 'rgba(255,255,255,.25)'; rr(ctx, W - 138, 104, 116, 4, 2); ctx.fill();
      ctx.fillStyle = S.combo >= 10 ? '#ff9a5c' : '#ffd23d'; rr(ctx, W - 138, 104, 116 * cp, 4, 2); ctx.fill();
      ctx.restore();
    }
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
    /* 상점 모드(일시정지)는 정비소 화면 자체로 전환되므로 여기서는 그리지 않는다 */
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
      /* zr12: 접지 그림자 */
      ctx.fillStyle = 'rgba(0,0,0,.30)';
      ctx.beginPath(); ctx.ellipse(0, 2, o.w * 0.56, 4.5, 0, 0, TAU); ctx.fill();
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
      } else if (o.kind === 'wreck') {
        /* 폐차 더미: 찌그러진 차 두 대가 쌓여 있다 */
        ctx.fillStyle = '#4e5a68'; rr(ctx, -46, -32, 66, 32, 7); ctx.fill(); ctx.strokeStyle = '#10141c'; ctx.lineWidth = 2.4; ctx.stroke();
        ctx.fillStyle = '#7a2d2d'; rr(ctx, -28, -60, 60, 30, 8); ctx.fill(); ctx.strokeStyle = '#140808'; ctx.lineWidth = 2.2; ctx.stroke();
        ctx.fillStyle = '#9fb6c9'; rr(ctx, 2, -54, 21, 12, 3); ctx.fill(); ctx.strokeStyle = '#1a2634'; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.fillStyle = '#161a22'; ctx.beginPath(); ctx.arc(-32, -4, 9, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(4, -4, 9, 0, TAU); ctx.fill();
        ctx.fillStyle = '#3b424f'; ctx.beginPath(); ctx.arc(-32, -4, 4, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(4, -4, 4, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,210,120,.4)'; ctx.fillRect(-44, -26, 21, 3.5);
        ctx.fillStyle = '#ffcf3d'; ctx.fillRect(14, -40, 10, 5);
        if (dmg > 0.35) { ctx.strokeStyle = '#120c0c'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-18, -60); ctx.lineTo(-6, -44); ctx.lineTo(-14, -32); ctx.lineTo(-2, -22); ctx.stroke(); }
      } else if (o.kind === 'barricade') {
        /* 높은 콘크리트 바리케이드 */
        ctx.fillStyle = '#8a8f9c'; rr(ctx, -46, -66, 92, 66, 4); ctx.fill(); ctx.strokeStyle = '#1c1f28'; ctx.lineWidth = 2.4; ctx.stroke();
        ctx.fillStyle = '#ffcf3d'; ctx.fillRect(-46, -62, 92, 9);
        ctx.fillStyle = '#181414'; for (var bk = -44; bk < 44; bk += 16) { ctx.beginPath(); ctx.moveTo(bk, -53); ctx.lineTo(bk + 8, -53); ctx.lineTo(bk + 14, -62); ctx.lineTo(bk + 6, -62); ctx.closePath(); ctx.fill(); }
        ctx.fillStyle = '#6d7280'; for (var bs = -34; bs <= 34; bs += 34) { ctx.beginPath(); ctx.moveTo(bs - 5, -66); ctx.lineTo(bs, -78); ctx.lineTo(bs + 5, -66); ctx.closePath(); ctx.fill(); }
        ctx.fillStyle = '#a9b0bf'; ctx.fillRect(-40, -28, 80, 4); ctx.fillRect(-40, -14, 80, 4);
        ctx.fillStyle = '#c9453d'; ctx.font = '900 10px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('봉쇄', 0, -38);
        if (dmg > 0.35) { ctx.strokeStyle = '#1a1c22'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(10, -66); ctx.lineTo(-2, -48); ctx.lineTo(8, -34); ctx.lineTo(-4, -14); ctx.stroke(); }
      } else if (o.kind === 'steel') {
        /* 철골 장애물: I빔 프레임 + X 브레이스 */
        ctx.strokeStyle = '#5c6b80'; ctx.lineWidth = 9; ctx.lineCap = 'butt';
        ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(-34, -92); ctx.moveTo(34, 0); ctx.lineTo(34, -92); ctx.moveTo(-40, -92); ctx.lineTo(40, -92); ctx.stroke();
        ctx.strokeStyle = '#93a4bd'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-34, -5); ctx.lineTo(-34, -88); ctx.moveTo(34, -5); ctx.lineTo(34, -88); ctx.stroke();
        ctx.strokeStyle = '#c98a2e'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(-34, -14); ctx.lineTo(34, -74); ctx.moveTo(34, -14); ctx.lineTo(-34, -74); ctx.stroke();
        ctx.fillStyle = '#ffcf3d'; rr(ctx, -24, -58, 48, 19, 3); ctx.fill();
        ctx.fillStyle = '#20140a'; ctx.font = '900 10px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('⚠ 철골', 0, -48);
        if (dmg > 0.35) { ctx.strokeStyle = '#14181f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(34, -74); ctx.lineTo(12, -60); ctx.lineTo(26, -44); ctx.stroke(); }
      } else {
        ctx.fillStyle = '#c9453d'; rr(ctx, -15, -46, 30, 46, 5); ctx.fill();
        ctx.strokeStyle = '#4a0f14'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#e0e4ee'; ctx.fillRect(-15, -34, 30, 5); ctx.fillRect(-15, -15, 30, 5); ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(-11, -44, 6, 42);
        ctx.fillStyle = '#ffe27a'; ctx.font = '900 13px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('☣', 0, -24);
        if (dmg > 0.35) { ctx.strokeStyle = '#2a0a0c'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-8, -46); ctx.lineTo(2, -33); ctx.lineTo(-4, -23); ctx.stroke(); }
      }
      /* zr12: 피격 화이트 플래시 */
      if (o.hitFlash > 0) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(255,240,210,' + Math.min(0.5, o.hitFlash * 4).toFixed(2) + ')';
        rr(ctx, -o.w / 2 - 2, -o.h - 2, o.w + 4, o.h + 4, 5); ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }
  }

  /* ── zr12: 노면 질감 — 아스팔트 그레인 · 마모된 차선 · 균열 ─────────── */
  function drawRoadDetail(ctx, t, left, right) {
    var wxw = curWeather();
    if (wxw.snow) return;
    for (var i = 0; i < ST.parts.length; i++) {
      var p = ST.parts[i];
      if (p.type !== 'flat' || p.x1 < left || p.x0 > right) continue;
      var xa = Math.max(p.x0, left), xb = Math.min(p.x1, right);
      if (xb - xa < 12) continue;
      for (var gx = Math.floor(xa / 15) * 15; gx < xb; gx += 15) {
        var h1 = hash1(gx * 0.071 + 5.3), h2 = hash1(gx * 0.037 + 9.1);
        if (h1 < 0.30) continue;
        var gy = groundAt(gx);
        if (isNaN(gy)) continue;
        ctx.fillStyle = h2 < 0.5 ? 'rgba(18,14,22,' + (0.16 + h1 * 0.14).toFixed(2) + ')' : 'rgba(255,230,200,' + (0.05 + h1 * 0.07).toFixed(2) + ')';
        ctx.fillRect(gx + h1 * 9, gy + 4 + h2 * 10, 1.6 + h1 * 1.8, 1.2 + h2);
      }
      for (var lx = Math.floor(xa / 54) * 54; lx < xb; lx += 54) {
        var hl = hash1(lx * 0.019 + 2.2);
        var ly = groundAt(lx) + 8.5;
        if (isNaN(ly)) continue;
        ctx.fillStyle = 'rgba(255,225,170,' + (0.20 + hl * 0.22).toFixed(2) + ')';
        var wl = 30 + hl * 10;
        var lx0 = Math.max(lx, xa), lx1 = Math.min(lx + wl, xb);
        if (lx1 > lx0) ctx.fillRect(lx0, ly, lx1 - lx0, 2.2);
      }
      for (var cx0 = Math.floor(xa / 150) * 150; cx0 < xb; cx0 += 150) {
        var hc = hash1(cx0 * 0.023 + 7.7);
        if (hc < 0.35) continue;
        var cxx = cx0 + hc * 70;
        var cy0 = groundAt(cxx) + 3;
        if (isNaN(cy0)) continue;
        ctx.strokeStyle = 'rgba(10,8,16,' + (0.34 + hc * 0.2).toFixed(2) + ')';
        ctx.lineWidth = 1.3; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(cxx, cy0);
        ctx.lineTo(cxx + 7, cy0 + 7); ctx.lineTo(cxx + 3, cy0 + 13); ctx.lineTo(cxx + 12, cy0 + 20 + hc * 8);
        ctx.moveTo(cxx + 7, cy0 + 7); ctx.lineTo(cxx + 15, cy0 + 9);
        ctx.stroke();
      }
    }
  }

  /* ── zr12: 타이어 스키드 마크 ───────────────────────────────────── */
  function drawSkidMarks(ctx, left, right) {
    if (!S.skids || !S.skids.length) return;
    ctx.save();
    ctx.lineCap = 'round';
    for (var i = 0; i < S.skids.length; i++) {
      var s = S.skids[i];
      if (s.x < left - 30 || s.x > right + 30) continue;
      var a = (s.a || 0.5) * clamp(s.life / s.maxLife, 0, 1);
      ctx.strokeStyle = 'rgba(14,10,14,' + a.toFixed(3) + ')';
      ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(s.x - s.len, s.y); ctx.lineTo(s.x + s.len, s.y); ctx.stroke();
    }
    ctx.restore();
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
    /* 표면 자갈·돌 질감 */
    for (var gx0 = Math.floor(left / 22) * 22; gx0 < right; gx0 += 22) {
      var gh = hash1(gx0 * 0.021 + 3.7);
      if (gh < 0.45) continue;
      var gpx = gx0 + gh * 14, gpy = groundAt(gpx);
      if (isNaN(gpy) || wxw.snow) continue;
      ctx.fillStyle = 'rgba(30,20,22,' + (0.22 + gh * 0.2).toFixed(2) + ')';
      ctx.beginPath(); ctx.ellipse(gpx, gpy + 7 + gh * 16, 1.8 + gh * 2.4, 1.2 + gh, gh * 3, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,220,180,.10)';
      ctx.fillRect(gpx + 2, gpy + 5 + gh * 14, 3, 1.2);
    }
    /* 흙 알갱이 */
    for (var qx = Math.floor(left / 60) * 60; qx < right; qx += 60) {
      var h = hash1(qx * 0.013);
      var px = qx + h * 30, py = groundAt(px) + 12 + h * 26;
      if (py > cy + H + 20) continue;
      ctx.fillStyle = wxw.snow ? 'rgba(255,255,255,.14)' : 'rgba(255,255,255,.055)';
      ctx.fillRect(px, py, 5 + h * 8, 2.5 + h * 2.5);
    }
    drawRoadDetail(ctx, t, left, right);
    drawSkidMarks(ctx, left, right);
    drawGaps(ctx, t, left, right);
    drawTunnels(ctx, t, left, right);
    drawOverpasses(ctx, t, left, right);
    if (ST.meta && ST.meta.final) drawFinalBase(ctx, t);
    else drawSafeZone(ctx, t, left, right);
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
    drawLaserBeam(ctx, t);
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
    /* 정비소 화면: 창고(차고/워크숍) 안에 현재 차량을 크게 전시한다 */
    if (S.mode === 'garage' || (S.mode === 'running' && S.shopPaused)) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, W, H);
      drawGarageScene(ctx, t);
      return;
    }
    var shx = 0, shy = 0;
    if (cam.shake > 0.15) {
      /* zr12: 방향성 셰이크 — 충돌·폭발 방향으로 편향된 흔들림 */
      var sdx = cam.shakeDX || 0, sdy = cam.shakeDY || 0, sdd = cam.shakeD || 0;
      var sbias = sdd > 0 ? clamp(cam.shake / sdd, 0, 1) * 0.8 : 0;
      shx = ((Math.random() * 2 - 1) + sdx * sbias) * cam.shake;
      shy = ((Math.random() * 2 - 1) * 0.86 + sdy * sbias) * cam.shake;
    } else if (cam.shake <= 0.05) { cam.shakeDX = 0; cam.shakeDY = 0; cam.shakeD = 0; }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawSky(ctx, t);
    drawSunRays(ctx, t);
    drawFarMesas(ctx, cam.x, t);
    drawFarSkylineFar(ctx, cam.x, t);
    drawFarCity(ctx, cam.x, t);
    drawMidLayer(ctx, cam.x, t);
    drawNearLayer(ctx, cam.x, t);
    drawStageTint(ctx);
    ctx.save();
    ctx.translate(-cam.x + shx, -cam.y + shy);
    drawWorld(ctx, t);
    ctx.restore();
    drawWeatherFx(ctx, t);
    drawAmbientDust(ctx, t);
    drawSpeedFx(ctx, t);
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
    /* zr17: 한 프레임 예외가 rAF 루프를 영구히 멈추지 않게 최소 안전장치 (원인은 cling 좌표에서 근본 수정) */
    try {
      update(dt);
      render();
    } catch (err) {
      S.loopErr = (S.loopErr || 0) + 1;
      S.loopErrMsg = String(err && err.message || err);
      if (S.loopErr === 1 && typeof console !== 'undefined') console.error('[zr] frame error (loop continues):', err);
    }
    if (!S.destroyed) S.rafId = requestAnimationFrame(loop);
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
      else if (c === 'ArrowUp' || c === 'KeyW') { keys.jump = true; e.preventDefault(); }
      else if (c === 'Space' || c === 'ShiftLeft' || c === 'ShiftRight') { keys.boost = true; e.preventDefault(); }
      else if (c === 'KeyF') { keys.fire = true; e.preventDefault(); }
      else if (c === 'KeyG' || e.key === 'ㅎ' || e.key === 'g' || e.key === 'G') { if (!e.repeat) toggleShop(); e.preventDefault(); }
    }, sig);
    window.addEventListener('keyup', function (e) {
      var c = e.code;
      if (c === 'ArrowRight' || c === 'KeyD') keys.gas = false;
      else if (c === 'ArrowLeft' || c === 'KeyA') keys.brake = false;
      else if (c === 'ArrowUp' || c === 'KeyW') keys.jump = false;
      else if (c === 'Space' || c === 'ShiftLeft' || c === 'ShiftRight') keys.boost = false;
      else if (c === 'KeyF') keys.fire = false;
    }, sig);
    window.addEventListener('blur', function () {
      keys.gas = keys.brake = keys.boost = keys.fire = keys.jump = false;
      touch.gas = touch.brake = touch.boost = touch.fire = touch.jump = false;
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

    els.go.addEventListener('click', function () {
      if (S.mode === 'running') {
        if (S.shopPaused) resumeRun(); else openShop();
        return;
      }
      startRun();
    }, sig);
    els.ragain.addEventListener('click', function () { startRun(); }, sig);
    els.rnext.addEventListener('click', function () { nextStage(); }, sig);
    els.rgarage.addEventListener('click', function () { gotoGarage(); }, sig);
    if (els.endNew) els.endNew.addEventListener('click', function () { newGameFromEnding(); }, sig);
    if (els.endGarage) els.endGarage.addEventListener('click', function () { endingToGarage(); }, sig);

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
      var tab = normTab(btn.getAttribute('data-tab') || 'garage');
      if (S.mode === 'running') { openShop(tab); return; }
      S.activeTab = tab;
      S.preview = null;
      SND.play('click');
      renderPanel();
      try { if (els.tabbody) els.tabbody.scrollTop = 0; } catch (err) {}
    }, sig);

    els.tabbody.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('[data-action]') : null;
      if (!btn) return;
      var action = btn.getAttribute('data-action');
      var id = btn.getAttribute('data-id') || '';
      var tierAttr = btn.getAttribute('data-tier');
      if (action) doAction(action, id, tierAttr === null ? undefined : Number(tierAttr));
    }, sig);
  }

  function destroy() {
    S.destroyed = true;
    S.mounted = false;
    if (S.rafId) { try { cancelAnimationFrame(S.rafId); } catch (e) {} S.rafId = 0; }
    clearTimeout(S.bannerTimer);
    clearTimeout(S.autoShopTimer); S.autoShopTimer = 0;
    if (S.ac) { try { S.ac.abort(); } catch (e) {} S.ac = null; }
    keys.gas = keys.brake = keys.boost = keys.fire = keys.jump = false;
    touch.gas = touch.brake = touch.boost = touch.fire = touch.jump = false;
    try { ZRAudio.destroy(); } catch (e) {}
  }

  function mount(root) {
    if (S.mounted) destroy();
    buildDom(root);
    S.mounted = true; S.destroyed = false; S.lastTs = 0; S.time = 0;
    S.activeTab = 'garage'; S.resetArmAt = 0;
    S.shopPaused = false;
    save = loadSave();
    if (migratedSave) { migratedSave = false; saveGame(); }
    /* zr13: 나가기 저장 스냅샷으로 최고 거리가 올라갔을 수 있어 홈 카드용 최고 기록 키도 맞춘다 */
    try {
      var bo = bestOverall();
      if (bo > (Number(Arcade.storage.get(BEST_KEY, 0)) || 0)) Arcade.storage.set(BEST_KEY, bo);
    } catch (e) {}
    ST = buildStageData(save.stage);
    resetIdleCar();
    bindEvents();
    renderPanel();
    updateHud();
    render();
    S.rafId = requestAnimationFrame(loop);
    return { destroy: destroy, save: saveHooks() };
  }

  /* ── zr13: 나가기 저장 팝업 훅 (app.js 공통 "현재 진행을 저장할까요?" 모달) ──
     다른 5종(버블 팝·사막의 왕자·스카이 윙·타워 디펜스·월척 낚시)과 같은 공통 모달을
     쓰기 위해 mount() 반환값의 save 훅으로 연결한다.
     · 저장하고 나가기 → 주행 중이면 아직 정산되지 않은 이번 판 코인·최고 거리·처치 수를
       반영한 세이브 스냅샷을 zombieroad_save 에 기록한다(차량·부품·도색·스테이지·날짜 포함).
     · 그냥 나가기 → 스냅샷을 쓰지 않으므로 미정산 이번 판 코인만 버리고,
       이미 저장된 차량·업그레이드·누적 코인은 그대로 남는다.
     · 재진입 시에는 저장된 세이브로 정비소(차고)에서 안전하게 시작한다. */
  function saveHasProgress() {
    return !!(S.mounted && !S.destroyed && (S.mode === 'garage' || S.mode === 'running' || S.mode === 'ended'));
  }
  function saveSnapshot() {
    var sv;
    try { sv = JSON.parse(JSON.stringify(save)); } catch (e) { sv = null; }
    if (!sv || typeof sv !== 'object') sv = defaultSave();
    sv.saveVer = SAVE_VER;
    sv.coins = Math.max(0, Math.floor(Number(sv.coins) || 0));
    if (S.mode === 'running' && S.run && S.car) {
      /* 아직 장부에 정산되지 않은 이번 판 코인을 합산한다 */
      sv.coins += Math.max(0, Math.floor(Number(S.run.coins) || 0));
      var distM = 0;
      try { distM = clamp(Math.floor((S.car.x - START_X) / PPM), 0, ST.meta.goalM); } catch (e2) { distM = 0; }
      if (ST && ST.meta) {
        var sk = escapeStage(ST.meta.n);
        if (!sv.stats) sv.stats = {};
        if (!sv.stats[sk]) sv.stats[sk] = { best: 0, clears: 0 };
        if (distM > (Number(sv.stats[sk].best) || 0)) sv.stats[sk].best = distM;
      }
      sv.totalKills = Math.max(0, Math.floor(Number(sv.totalKills) || 0)) + Math.max(0, Math.floor(Number(S.run.kills) || 0));
    }
    return sv;
  }
  function saveSummary(sv) {
    if (!sv) return '';
    var v = VEHICLES[sv.car] || VEHICLES.compact;
    var out = '🪙 ' + fmtNum(Number(sv.coins) || 0) + ' · ' + (v.emoji || '🚗') + ' ' + (v.name || '경차') + ' · 스테이지 ' + (Number(sv.stage) || 1);
    if (S.mode === 'running' && S.run && S.car && ST && ST.meta) {
      var dm = 0;
      try { dm = clamp(Math.floor((S.car.x - START_X) / PPM), 0, ST.meta.goalM); } catch (e) { dm = 0; }
      out += ' · 주행 ' + fmtNum(dm) + 'm';
    }
    return out;
  }
  function saveLoadState(sv) {
    if (!sv || typeof sv !== 'object') return false;
    try { Arcade.storage.set(SAVE_KEY, sv); } catch (e) { return false; }
    save = loadSave();
    ST = buildStageData(save.stage);
    S.activeTab = 'garage';
    resetIdleCar();
    renderPanel(); updateHud();
    return true;
  }
  function saveHooks() {
    return {
      key: SAVE_KEY,
      hasProgress: saveHasProgress,
      getState: saveSnapshot,
      summary: saveSummary,
      load: saveLoadState,
      clear: function () {},
      saved: function () { return null; },
      wantsEntryPrompt: function () { return false; }
    };
  }

  /* ── 테스트 후크 (운영 빌드에서는 비활성) ───────────────────────── */
  if (TEST_HOOK) {
    window.__zr = {
      snapshot: function () {
        var c = S.car, st = S.stats || getStats();
        var wx = curWeather();
        return {
          mode: S.mode, shopPaused: !!S.shopPaused, activeTab: S.activeTab, shopView: null,
          panelShopMode: !!(els.root && els.root.classList.contains('is-garage') && els.root.classList.contains('is-paused')), shopBannerShown: !!(els.gsheet && getComputedStyle(els.gsheet).display !== 'none'), goText: els.go ? els.go.textContent : '', shopLabel: els.shopbtn ? els.shopbtn.textContent : '',
          garageScreen: !!(els.root && els.root.classList.contains('is-garage')), pausedChip: !!(els.root && els.root.classList.contains('is-paused')), perfCount: els.perf ? els.perf.querySelectorAll('.zr-stat').length : 0,
          bottomShown: !!(els.bottom && getComputedStyle(els.bottom).display !== 'none'), sheetShown: !!(els.gsheet && getComputedStyle(els.gsheet).display !== 'none'),
          perf: els.perf ? Array.prototype.map.call(els.perf.querySelectorAll('.zr-stat'), function (el) { return el.textContent; }) : [],
          stage: save.stage, save: JSON.parse(JSON.stringify(save)),
          previewCar: (function () { var pv = previewSave(); return pv ? pv.car : save.car; })(),
          endingActive: !!S.endingActive,
          car: c ? { x: c.x, y: c.y, vx: c.vx, vy: c.vy, ang: c.ang, av: c.av, fuel: c.fuel, hp: c.hp, boost: c.boost, onGround: c.onGround, airTime: c.airTime, stuckT: c.stuckT, boosting: c.boosting, layer: c.curLayer || 0, ammo: c.ammo, ammoMax: c.ammoMax, jumpCd: c.jumpCd || 0, jumped: !!c.jumped,
            armorDur: c.armorDur ? Object.assign({}, c.armorDur) : null, armorLv: c.armorLv ? Object.assign({}, c.armorLv) : null, bodyHits: c.bodyHits || 0 } : null,
          stats: { maxSpeed: st.maxSpeed, accel: st.accel, grip: st.grip, hpMax: st.hpMax, fuelMax: st.fuelMax, boostMax: st.boostMax, hitPower: st.hitPower, weapon: st.weapon ? st.weapon.id : null, weaponLvl: st.weaponLvl, weaponAmmo: st.weaponAmmo, armor: st.armor, armorMax: st.armorMax, frontTaken: st.frontTaken, sideTaken: st.sideTaken, rearTaken: st.rearTaken, v: st.v.id, len: st.v.len },
          run: S.run ? Object.assign({}, S.run) : null,
          ceilHits: c ? (c.ceilHits || 0) : 0, ceilTouch: c ? (c.ceilTouch || 0) : 0,
          roofH: st && st.v ? Math.round(vehicleTopOf(st.v)) : 0,
          carH: st && st.v ? Math.round(vehicleTopOf(st.v) + vehicleBottomOf(st.v)) : 0,
          decal: save.decal, decals: save.decals ? save.decals.slice() : [], paints: save.paints ? save.paints.slice() : [],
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
          laserOn: !!S.laserOn, laserBeam: S.laserBeam ? { x0: S.laserBeam.x0, y0: S.laserBeam.y0, x1: S.laserBeam.x1, y1: S.laserBeam.y1, hit: S.laserBeam.hit } : null,
          titles: { rtitle: els.rtitle ? els.rtitle.textContent : '', resultShown: els.result ? els.result.classList.contains('show') : false, startShown: false },
          ending: {
            shown: !!(els.ending && els.ending.classList.contains('show')),
            title: els.ending && els.ending.querySelector('h2') ? els.ending.querySelector('h2').textContent : '',
            day: els.endDay ? els.endDay.textContent : '', kills: els.endKills ? els.endKills.textContent : '',
            car: els.endCar ? els.endCar.textContent : '', best: els.endBest ? els.endBest.textContent : '', run: els.endRun ? els.endRun.textContent : '',
            confetti: els.confetti ? els.confetti.querySelectorAll('i').length : 0,
            pending: !!S.endingPending
          },
          preview: { shown: !!(els.gprev && !els.gprev.hidden), text: els.gprev ? els.gprev.textContent : '', kind: S.preview ? S.preview.kind : null, id: S.preview ? S.preview.id : null, tier: S.preview ? S.preview.tier : null, garageCar: (function () { var pv = previewSave(); return pv ? pv.car : save.car; })(), weapon: (function () { var pv = previewSave(); return pv ? pv.weapon : save.weapon; })(), paint: (function () { var pv = previewSave(); return pv ? pv.paint : save.paint; })(), decal: (function () { var pv = previewSave(); return pv ? pv.decal : save.decal; })(), car: (function () { var pv = previewSave(); return pv ? pv.car : save.car; })() },
          stageCount: STAGES.length,
          stageBtns: els.stages ? Array.prototype.map.call(els.stages.querySelectorAll('.zr-stagebtn'), function (b) { return { n: b.getAttribute('data-stage'), t: b.textContent, disabled: b.disabled, active: b.classList.contains('is-active') }; }) : []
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
      openTab: function (tab) { S.activeTab = normTab(tab); S.preview = null; renderPanel(); },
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
        if (o.decal) save.decal = o.decal;
        if (Array.isArray(o.paints)) save.paints = o.paints.slice();
        if (Array.isArray(o.decals)) save.decals = o.decals.slice();
        if (o.autoFire !== undefined) save.autoFire = !!o.autoFire;
        saveGame(); ST = buildStageData(save.stage); resetIdleCar(); renderPanel(); updateHud();
        return JSON.parse(JSON.stringify(save));
      },
      refreshStage: function () { ST = buildStageData(save.stage); resetIdleCar(); renderPanel(); updateHud(); },
      geo: function () {
        var b = ST ? ST.blocks : [];
        return {
          tunnelCeilOff: TUNNEL_CEIL_OFF, needClear: NEED_CLEAR, tunnelDepth: TUNNEL_CEIL_OFF + NEED_CLEAR,
          maxVehH: Math.round(MAX_VEH_HEIGHT), maxVehLen: Math.round(MAX_VEH_LEN), clearMargin: CLEAR_MARGIN,
          carTop: S.stats && S.stats.v ? Math.round(vehicleTopOf(S.stats.v)) : 0,
          carBottom: S.stats && S.stats.v ? Math.round(vehicleBottomOf(S.stats.v)) : 0,
          underpasses: b.filter(function (z) { return z.kind === 'underpass'; }).map(function (z) {
            return { x0: Math.round((z.x0 - START_X) / PPM), gapX0: Math.round((z.gapX0 - START_X) / PPM), gapX1: Math.round((z.gapX1 - START_X) / PPM), gapLen: Math.round(z.gapX1 - z.gapX0), ceilY: Math.round(z.ceilY), floorY: Math.round(z.floorY), clear: Math.round(z.floorY - z.ceilY), tFlatEnd: Math.round((z.tFlatEnd - START_X) / PPM), tEnd: Math.round((z.t1 - START_X) / PPM) };
          }),
          overpasses: b.filter(function (z) { return z.kind === 'overpass'; }).map(function (z) {
            return { x0: Math.round((z.x0 - START_X) / PPM), x1: Math.round((z.x1 - START_X) / PPM), deckY: Math.round(z.deckY), underClear: Math.round(z.base - (z.deckY + 16)), rampX0: Math.round((z.rampX0 - START_X) / PPM), lipX: Math.round((z.lipX - START_X) / PPM), lipY: Math.round(z.lipY), base: Math.round(z.base) };
          }),
          fuelPickups: ST ? ST.pickups.filter(function (p) { return p.kind === 'fuel'; }).map(function (p) { return { m: Math.round((p.x - START_X) / PPM), layer: p.layer || 0, val: p.val }; }) : []
        };
      },
      doAction: function (a, id, tier) { doAction(a, id, tier); return JSON.parse(JSON.stringify(save)); },
      step: function (dt) { update(dt || 1 / 60); return this.snapshot(); },
      render: function () { render(); },
      getS: function () { return S; },
      armorArt: function () { var r = {}; for (var k in ARMOR_ART) r[k] = { cls: ARMOR_ART[k].cls, roofY: ARMOR_ART[k].roofY, noseX: ARMOR_ART[k].noseX, roofX0: ARMOR_ART[k].roofX0, roofX1: ARMOR_ART[k].roofX1, avoid: ARMOR_ART[k].roofAvoid || null, skirt: ARMOR_ART[k].skirt || null }; return r; },
      groundAt: function (x) { return groundAt(x); },
      /* 스테이지 배치(미터 단위) — 밸런스 점검용 */
      layout: function () {
        return {
          parts: ST.parts.map(function (p) { return { type: p.type, x0: Math.round((p.x0 - START_X) / PPM), x1: Math.round((p.x1 - START_X) / PPM), opt: p.opt || {} }; }),
          gaps: ST.gaps.map(function (g) { return { x0: Math.round((g.x0 - START_X) / PPM), x1: Math.round((g.x1 - START_X) / PPM), kind: g.kind }; }),
          blocks: ST.blocks.map(function (b) { return { kind: b.kind, x0: Math.round((b.x0 - START_X) / PPM), x1: Math.round((b.x1 - START_X) / PPM) }; }),
          fuel: ST.pickups.filter(function (p) { return p.kind === 'fuel'; }).map(function (p) { return Math.round((p.x - START_X) / PPM); }),
          coinPts: ST.pickups.filter(function (p) { return p.kind === 'coin'; }).map(function (p) { return Math.round((p.x - START_X) / PPM); }),
          zombies: ST.zombieSpawns.map(function (s) { return { x: Math.round((s.x - START_X) / PPM), type: s.type, layer: s.layer || 0 }; }),
          obstacles: ST.obstacles.map(function (o) { return { x: Math.round((o.x - START_X) / PPM), kind: o.kind, layer: o.layer || 0 }; })
        };
      },
      /* 자동 주행 봇(밸런스 점검용): 가속+사격 유지, 장애물·좀비 앞 점프, 계곡/경사로 부스트 */
      autoRun: function (maxSeconds, o) {
        o = o || {};
        var step = 1 / 60, t = 0, guard = 0;
        var st0 = S.stats || getStats(), v0 = st0.v;
        var bot = { jumps: 0, boosts: 0 };
        while (t < maxSeconds - 1e-9 && guard++ < 80000 && S.mode === 'running') {
          keys.gas = true; keys.fire = o.fire !== false; keys.brake = false;
          var c = S.car, wantBoost = false, wantJump = false;
          if (c) {
            var cl = c.curLayer || 0;
            for (var gi = 0; gi < ST.gaps.length && cl === 0; gi++) {
              var g = ST.gaps[gi];
              if (c.x > g.rampX0 - 240 && c.x < g.x1 + 10) { wantBoost = true; break; }
            }
            if (!wantBoost && cl === 0) {
              for (var bi = 0; bi < ST.blocks.length; bi++) {
                var b = ST.blocks[bi];
                if (b.kind === 'overpass' && c.x > b.rampX0 - 110 && c.x < b.lipX + 10) { wantBoost = true; break; }
              }
            }
            if (c.onGround && (c.jumpCd || 0) <= 0) {
              var look = Math.max(64, Math.abs(c.vx) * 0.30);
              var slp = slopeAt(c.x);
              if (cl === 0 && Math.abs(slp) < 0.10) {
                for (var oi = 0; oi < S.obstacles.length && !wantJump; oi++) {
                  var ob = S.obstacles[oi];
                  if (ob.broken || (ob.layer || 0) !== cl) continue;
                  var dd = ob.x - c.x;
                  if (dd > v0.len * 0.5 + 4 && dd < v0.len * 0.5 + look) wantJump = true;
                }
              }
              for (var gi2 = 0; gi2 < ST.gaps.length && !wantJump && cl === 0; gi2++) {
                var g2 = ST.gaps[gi2];
                if (g2.kind === 'underpass') continue;
                if (c.x > g2.x0 - 30 && c.x < g2.x0 + 6) wantJump = true;
              }
            }
          }
          if (c && !c.onGround && c.airTime > 0.04) {
            /* 공중 자세: 앞으로 기울면 ← 브레이크로 들고, 너무 들리면 → 가속으로 눕힌다 */
            keys.brake = c.ang > 0.08;
            keys.gas = c.ang < -0.22;
          }
          keys.boost = !!wantBoost && !!c && c.boost > 0.006;
          keys.jump = !!wantJump;
          if (wantJump) bot.jumps++;
          if (keys.boost) bot.boosts++;
          update(step); t += step;
        }
        keys.gas = keys.fire = keys.boost = keys.jump = false;
        keys.brake = false;
        var s = this.snapshot();
        s.bot = bot;
        return s;
      }
    };
  }

  /* ══ 사운드 풀세트: 실시간 엔진 · BGM · 좀비 비명 (DGSound 음소거/볼륨 연동) ══ */
  var ZRAudio = (function () {
    var ctx = null, master = null, engine = null, bgmGain = null, failed = false;
    var bgmTimer = 0, bgmStep = 0, bgmNext = 0, bgmWant = false;
    var st = { screams: 0, armorBreak: 0, boost: 0, crates: 0, records: 0, lasers: 0, lastScream: 0, voices: 0, engineOn: false, bgmOn: false, targetGain: 0, muted: false, sfx2: 0 };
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
        bgmGain.gain.value = 0.68;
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
        /* zr12: 저역 서브 럼블 추가 (과하지 않게) */
        var o4 = ctx.createOscillator(); o4.type = 'sine'; o4.frequency.value = 27.5;
        var g4 = ctx.createGain(); g4.gain.value = 0.55;
        o4.connect(g4); g4.connect(g);
        o1.start(t); o2.start(t); o3.start(t); o4.start(t); ns.start(t);
        engine = { o1: o1, o2: o2, o3: o3, o4: o4, lp: lp, g: g, ng: ng, nf: nf, rpm: 0.2, on: false };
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
    /* zr12: 짧은 톤 합성 헬퍼 (피치 슬라이드 + ADSR) */
    function blip(freq, freq2, dur, type, vol, when) {
      if (!ctx || !master) return;
      try {
        var t = when || ctx.currentTime;
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
        if (freq2) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq2), t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(master);
        o.start(t); o.stop(t + dur + 0.02);
      } catch (e) {}
    }
    function play(name, arg) {
      if (name === 'scream') return scream(arg);
      if (name === 'armorBreak') return armorBreak();
      if (name === 'boost') {
        st.boost++; st.sfx2++;
        /* 니트로 제트 후쉬 + 팝 (다층 레이어) */
        noiseBurst(0.34, 420, 2800, 'bandpass', 1.4, 0.30);
        if (ensure() && master) { blip(180, 48, 0.22, 'sine', 0.30); blip(920, 240, 0.15, 'sawtooth', 0.05); noiseBurst(0.5, 1800, 400, 'highpass', 0.8, 0.10); }
        return;
      }
      if (name === 'land') { if (!ensure() || !master) return; st.sfx2++; blip(120, 38, 0.22, 'sine', 0.42); noiseBurst(0.12, 260, 80, 'lowpass', 0.7, 0.34); return; }
      if (name === 'shotgun') { st.sfx2++; noiseBurst(0.22, 900, 180, 'lowpass', 0.7, 0.46); if (ensure() && master) { blip(150, 44, 0.2, 'square', 0.20); noiseBurst(0.08, 2600, null, 'highpass', 0.6, 0.18); } return; }
      if (name === 'vulcan') { st.sfx2++; noiseBurst(0.06, 1700, 600, 'bandpass', 1.1, 0.22); if (ensure() && master) blip(230, 110, 0.05, 'square', 0.10); return; }
      if (name === 'rifle') { st.sfx2++; noiseBurst(0.09, 2100, 700, 'bandpass', 1.2, 0.24); if (ensure() && master) blip(320, 120, 0.06, 'square', 0.08); return; }
      if (name === 'cannon') { st.sfx2++; noiseBurst(0.36, 520, 70, 'lowpass', 0.8, 0.5); if (ensure() && master) blip(110, 32, 0.34, 'sine', 0.5); return; }
      if (name === 'rocket') { st.sfx2++; noiseBurst(0.42, 900, 3000, 'bandpass', 1.1, 0.26); if (ensure() && master) blip(260, 700, 0.28, 'sawtooth', 0.08); return; }
      if (name === 'drum') { st.sfx2++; noiseBurst(0.5, 420, 60, 'lowpass', 0.8, 0.55); if (ensure() && master) { blip(96, 30, 0.42, 'sine', 0.55); noiseBurst(0.2, 2400, null, 'highpass', 0.8, 0.18); } return; }
      if (name === 'smash') { st.sfx2++; noiseBurst(0.24, 1300, 300, 'bandpass', 1.4, 0.4); if (ensure() && master) blip(420, 90, 0.2, 'square', 0.14); return; }
      if (name === 'explosion') { st.sfx2++; noiseBurst(0.55, 600, 60, 'lowpass', 0.8, 0.5); if (ensure() && master) { blip(130, 30, 0.6, 'sine', 0.5); noiseBurst(0.25, 2000, 400, 'bandpass', 0.9, 0.22); } return; }
      if (name === 'coin') { if (!ensure() || !master) return; st.sfx2++; blip(1318, 0, 0.09, 'triangle', 0.16); blip(1760, 0, 0.14, 'triangle', 0.14, ctx.currentTime + 0.06); return; }
      if (name === 'gem') { if (!ensure() || !master) return; st.sfx2++; blip(1568, 0, 0.10, 'sine', 0.16); blip(2093, 0, 0.16, 'sine', 0.14, ctx.currentTime + 0.07); blip(2637, 0, 0.22, 'sine', 0.10, ctx.currentTime + 0.14); return; }
      if (name === 'fuel') { if (!ensure() || !master) return; st.sfx2++; blip(660, 990, 0.16, 'triangle', 0.16); blip(990, 1320, 0.20, 'triangle', 0.14, ctx.currentTime + 0.07); return; }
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
      if (name === 'bladeSlice') {
        /* 범퍼 칼날: 금속 칼날이 좀비를 베는 "촤악" + 묵직한 타격 */
        st.sfx2++;
        noiseBurst(0.10, 3600, 900, 'bandpass', 2.4, 0.34);
        if (ensure() && master) { blip(2250, 720, 0.075, 'sawtooth', 0.11); blip(300, 110, 0.11, 'square', 0.14); }
        return;
      }
      if (name === 'laser') {
        st.lasers++;
        if (!ensure() || !master) return;
        try {
          var lt = ctx.currentTime;
          var lo = ctx.createOscillator(), lg = ctx.createGain(), lf = ctx.createBiquadFilter();
          lo.type = 'sawtooth';
          lo.frequency.setValueAtTime(1650 + Math.random() * 140, lt);
          lo.frequency.exponentialRampToValueAtTime(520, lt + 0.13);
          lf.type = 'bandpass'; lf.Q.value = 3.2;
          lf.frequency.setValueAtTime(2300, lt); lf.frequency.exponentialRampToValueAtTime(720, lt + 0.13);
          lg.gain.setValueAtTime(0.0001, lt);
          lg.gain.exponentialRampToValueAtTime(0.2, lt + 0.012);
          lg.gain.exponentialRampToValueAtTime(0.0001, lt + 0.15);
          lo.connect(lf); lf.connect(lg); lg.connect(master);
          lo.start(lt); lo.stop(lt + 0.17);
          noiseBurst(0.05, 3200, null, 'highpass', 0.8, 0.07);
        } catch (e) {}
        return;
      }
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
            eng.o4.frequency.setTargetAtTime((baseF + wob) * 0.5, t, 0.03);
            eng.g.gain.setTargetAtTime(0.04 + eng.rpm * 0.085 + (gas ? 0.025 : 0), t, 0.06);
            /* zr12: 니트로 분사 중에는 제트 화이트노이즈 밴드를 고역으로 올려 후쉬(whoosh) */
            eng.ng.gain.setTargetAtTime(0.012 + eng.rpm * 0.035 + (c.boosting ? 0.045 : 0), t, c.boosting ? 0.04 : 0.08);
            eng.nf.frequency.setTargetAtTime(c.boosting ? 2400 : (95 + eng.rpm * 120), t, 0.07);
            eng.on = true; st.engineOn = true;
          } else if (eng.on) {
            eng.g.gain.setTargetAtTime(0.0001, t, 0.045);
            eng.ng.gain.setTargetAtTime(0.0001, t, 0.045);
            eng.on = false; st.engineOn = false;
          } else st.engineOn = false;
        } catch (e) {}
      }
      /* BGM: 주행·정비소·결과 화면에서 계속 흐른다 (앱 일시정지·음소거·BGM OFF일 때만 멈춤) */
      var bgmMode = (S.mode === 'running' || S.mode === 'garage' || S.mode === 'ended') && !(Arcade.isPaused && Arcade.isPaused());
      var wantBgm = bgmMode && save.bgm !== false && vf > 0;
      if (wantBgm) { bgmWant = true; startBgmTimer(); st.bgmOn = true; }
      else if (bgmWant || bgmTimer) stopBgmTimer();
    }
    function destroy() {
      stopBgmTimer();
      st.engineOn = false; st.bgmOn = false;
      if (engine) { try { engine.o1.stop(); engine.o2.stop(); engine.o3.stop(); if (engine.o4) engine.o4.stop(); } catch (e) {} }
      engine = null;
      if (ctx) { try { ctx.close(); } catch (e) {} }
      ctx = null; master = null; bgmGain = null;
    }
    return {
      unlock: unlock, play: play, startRun: startRun, stopRun: stopRun, tick: tick, destroy: destroy,
      state: function () {
        return { engineOn: st.engineOn, bgmOn: st.bgmOn, bgmWant: bgmWant, bgmGain: bgmGain ? bgmGain.gain.value : 0, screams: st.screams, armorBreak: st.armorBreak, boost: st.boost, crates: st.crates, records: st.records, lasers: st.lasers, sfx2: st.sfx2, unlocked: !!ctx, ctxState: ctx ? ctx.state : 'none', masterGain: master ? master.gain.value : 0, targetGain: st.targetGain, muted: st.muted, failed: failed };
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
    desc: '경차 한 대로 시작해 사막 버기·군용 험비·소방차·MLRS 장갑차·로켓 부스터 슈퍼 탱크까지 18종 차량을 업그레이드해 좀비 군단을 돌파! 엔진·미션·바퀴·부스터·연료·장갑·무기를 각자 탭에서 단계별로 튜닝하고 점프로 계곡과 좀비 떼를 뛰어넘어 안전지대까지 질주하세요.',
    bestKey: BEST_KEY,
    formatBest: function (v) { return (v && v > 0) ? (Arcade.fmtNumber(Math.round(v)) + 'm') : '-'; },
    controls: '→/D 가속 · ←/A 브레이크·공중자세 · ↑/W 점프 · Space 부스트 · F 사격 · G 상점 · Esc 일시정지',
    mount: function (root) { return mount(root); }
  });
})();
