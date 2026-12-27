/* 동구 아케이드 — 공용 앱 (라우터 · 기록 저장 · 홈 렌더링) */
(function () {
  'use strict';

  /* ── GA4 이벤트 도우미 (태그가 없거나 차단돼도 오류 없이 통과) ── */
  function gaEvent(name, params) {
    try {
      if (typeof window.gtag === 'function') window.gtag('event', name, params || {});
    } catch (e) {}
  }

  /* ── 정적 자산 버전 (index.html의 ?v=20261220j와 같은 값) ──
     게임 스크립트를 동적으로 불러올 때도 같은 버전 쿼리를 붙여
     브라우저 옛 JS 캐시 때문에 이전 버전이 실행되는 일을 막는다. */
  var ASSET_VER = '20261222sv1';
  function versionedAsset(url) {
    if (!url || !/\.(js|css)(\?|$)/i.test(url)) return url;
    if (/([?&])v=/.test(url)) return url;
    return url + (url.indexOf('?') >= 0 ? '&' : '?') + 'v=' + ASSET_VER;
  }
  function loadGameScript(id) {
    return new Promise(function (resolve, reject) {
      var src = versionedAsset('js/games/' + id + '.js');
      var s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = function () { resolve(src); };
      s.onerror = function () { reject(new Error('game script load failed: ' + id)); };
      document.head.appendChild(s);
    });
  }

  var PREFIX = 'dg_arcade_v1:';
  var storage = {
    get: function (key, fallback) {
      try {
        var raw = localStorage.getItem(PREFIX + key);
        return raw === null ? (fallback === undefined ? null : fallback) : JSON.parse(raw);
      } catch (e) {
        return fallback === undefined ? null : fallback;
      }
    },
    set: function (key, value) {
      try {
        localStorage.setItem(PREFIX + key, JSON.stringify(value));
        return true;
      } catch (e) {
        return false;
      }
    },
    remove: function (key) {
      try { localStorage.removeItem(PREFIX + key); } catch (e) {}
    }
  };

  function pad2(n) {
    return (n < 10 ? '0' : '') + n;
  }

  function fmtTime(totalSeconds) {
    var s = Math.max(0, Math.floor(Number(totalSeconds) || 0));
    var m = Math.floor(s / 60);
    s = s % 60;
    return m + ':' + pad2(s);
  }

  function fmtNumber(n) {
    try { return Number(n).toLocaleString('ko-KR'); } catch (e) { return String(n); }
  }

  /* ── 게임 카드 썸네일: 다이나믹 SVG 아트 ─────────── */
  var ART = {
    td:
      '<svg viewBox="0 0 240 140" aria-hidden="true">' +
        '<path d="M4 52 H200 V76 H28 V102 H216" fill="none" stroke="#6b7686" stroke-width="14" stroke-linejoin="round" stroke-linecap="round"/>' +
        '<path d="M4 52 H200 V76 H28 V102 H216" fill="none" stroke="#ffd65a" stroke-width="2.2" stroke-dasharray="7 8" stroke-linejoin="round" stroke-linecap="round" class="a-dash"/>' +
        '<g class="a-bob d2">' +
          '<rect x="18" y="38" width="12" height="16" rx="4" fill="#dc2626" stroke="#fff" stroke-width="1.8"/>' +
          '<circle cx="24" cy="32" r="6" fill="#991b1b" stroke="#fff" stroke-width="1.6"/>' +
          '<rect x="29" y="43" width="13" height="3.4" rx="1.7" fill="#1f2937"/>' +
        '</g>' +
        '<g class="a-bob d3">' +
          '<rect x="44" y="64" width="12" height="16" rx="4" fill="#dc2626" stroke="#fff" stroke-width="1.8"/>' +
          '<circle cx="50" cy="58" r="6" fill="#991b1b" stroke="#fff" stroke-width="1.6"/>' +
          '<rect x="55" y="69" width="13" height="3.4" rx="1.7" fill="#1f2937"/>' +
        '</g>' +
        '<g class="a-pulse">' +
          '<circle cx="110" cy="76" r="5.6" fill="#e11d48" stroke="#fff" stroke-width="1.6"/>' +
          '<line x1="101" y1="69" x2="119" y2="83" stroke="#fff" stroke-width="2.2"/><line x1="101" y1="83" x2="119" y2="69" stroke="#fff" stroke-width="2.2"/>' +
          '<circle cx="101" cy="69" r="2.6" fill="#fde047"/><circle cx="119" cy="69" r="2.6" fill="#fde047"/><circle cx="101" cy="83" r="2.6" fill="#fde047"/><circle cx="119" cy="83" r="2.6" fill="#fde047"/>' +
        '</g>' +
        '<g class="a-bob">' +
          '<ellipse cx="70" cy="114" rx="21" ry="7.5" fill="#b8955a" stroke="#fff" stroke-width="2"/>' +
          '<rect x="59" y="96" width="22" height="18" rx="7" fill="#4d7c0f" stroke="#fff" stroke-width="2"/>' +
          '<circle cx="70" cy="89" r="8.5" fill="#65a30d" stroke="#fff" stroke-width="2"/>' +
          '<rect x="76" y="85" width="24" height="6.4" rx="3" fill="#28303f" stroke="#fff" stroke-width="1.4"/>' +
          '<circle cx="102" cy="88" r="5.4" fill="#fff3b0" class="a-zoom"/>' +
        '</g>' +
        '<g class="a-bob d2">' +
          '<rect x="82" y="124" width="52" height="9" rx="4" fill="#1f2937"/>' +
          '<rect x="87" y="111" width="42" height="15" rx="5" fill="#38bdf8" stroke="#fff" stroke-width="2"/>' +
          '<circle cx="112" cy="115" r="7.5" fill="#bae6fd" stroke="#fff" stroke-width="1.6"/>' +
          '<rect x="116" y="112" width="26" height="5.4" rx="2.7" fill="#1e293b"/>' +
        '</g>' +
        '<g class="a-zoom">' +
          '<path d="M138 104 L166 72" stroke="rgba(255,180,80,.85)" stroke-width="7" stroke-linecap="round"/>' +
          '<path d="M164 74 l13 -15 5 9 -9 11z" fill="#f8fafc" stroke="#fff" stroke-width="1.4"/>' +
          '<circle cx="180" cy="56" r="4.4" fill="#ef4444"/>' +
          '<circle cx="152" cy="88" r="10" fill="rgba(255,220,120,.55)" class="a-pulse"/>' +
        '</g>' +
        '<g class="a-bob">' +
          '<rect x="176" y="86" width="54" height="42" rx="6" fill="#eef2f8" stroke="#fff" stroke-width="2.2"/>' +
          '<rect x="172" y="78" width="62" height="11" rx="4" fill="#3d5a45" stroke="#fff" stroke-width="2"/>' +
          '<rect x="184" y="94" width="10" height="9" rx="2" fill="#7df3ff"/><rect x="199" y="94" width="10" height="9" rx="2" fill="#7df3ff"/><rect x="214" y="94" width="10" height="9" rx="2" fill="#7df3ff"/>' +
          '<rect x="196" y="110" width="16" height="18" rx="3" fill="#25314c"/>' +
          '<line x1="220" y1="78" x2="220" y2="56" stroke="#fff" stroke-width="2.4"/>' +
          '<path d="M220 56 l17 5 -17 7z" fill="#ff5c5c" stroke="#fff" stroke-width="1.4"/>' +
          '<circle cx="220" cy="52" r="3.4" fill="#ff5c5c" class="a-pulse"/>' +
        '</g>' +
        '<path d="M34 14 l4 9 10 1 -7 7 2 10 -9 -5 -9 5 2 -10 -7 -7 10 -1z" fill="#ffe27a" class="a-spin"/>' +
      '</svg>',
    canyonhawk:
      '<svg viewBox="0 0 240 140" aria-hidden="true">' +
        '<defs>' +
          '<linearGradient id="chHull" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b8ddf2"/><stop offset=".34" stop-color="#3e5870"/><stop offset="1" stop-color="#182434"/></linearGradient>' +
          '<linearGradient id="chGlass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".35" stop-color="#8fe6ff"/><stop offset="1" stop-color="#12406e"/></linearGradient>' +
          '<linearGradient id="chSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b3f7a"/><stop offset=".55" stop-color="#ff8f6a"/><stop offset="1" stop-color="#ffe0a8"/></linearGradient>' +
        '</defs>' +
        '<rect x="0" y="0" width="240" height="140" fill="url(#chSky)"/>' +
        '<circle cx="198" cy="36" r="19" fill="#ffd46a"/>' +
        '<circle cx="198" cy="36" r="30" fill="rgba(255,200,110,.35)"/>' +
        '<path d="M0 104 Q26 78 54 94 T108 92 T162 96 T214 84 T240 92 V140 H0 Z" fill="#a04a34"/>' +
        '<path d="M0 118 Q36 100 78 112 T150 110 T206 114 T240 108 V140 H0 Z" fill="#6a2a20"/>' +
        '<path d="M0 132 H240 V140 H0 Z" fill="#3c1812"/>' +
        '<ellipse cx="116" cy="36" rx="86" ry="6" fill="rgba(235,246,255,.28)"/>' +
        '<line x1="30" y1="36" x2="202" y2="36" stroke="rgba(255,255,255,.8)" stroke-width="3" stroke-linecap="round" class="a-zoom"/>' +
        '<rect x="112" y="32" width="7" height="16" rx="3.5" fill="#0c1420"/>' +
        '<ellipse cx="115" cy="33" rx="8" ry="4" fill="#3e5870"/>' +
        '<path d="M86 63 C70 63 54 58 40 54 L39 63 C54 66 70 72 88 75 Z" fill="#182434"/>' +
        '<path d="M44 55 C40 45 33 39 25 38 C23 45 27 51 33 55 L41 59 Z" fill="#3e5870"/>' +
        '<path d="M25 38 L36 44 L29 51 Z" fill="#ffb02e"/>' +
        '<circle cx="40" cy="62" r="9" fill="#0a121e"/><circle cx="40" cy="62" r="5" fill="#182434"/><circle cx="40" cy="62" r="5" fill="none" stroke="#a8d0e8" stroke-width="1.6"/>' +
        '<path d="M30 64 L27 72 L48 72" fill="none" stroke="#0a121e" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="M190 69 C189 60 180 54 166 51 C150 43 120 41 98 45 C84 47 73 53 64 60 L64 70 C76 77 102 81 130 81 C152 81 172 79 182 74 C186 72 190 72 190 69 Z" fill="url(#chHull)"/>' +
        '<path d="M176 54 C163 45 140 42 127 46 C123 53 126 60 133 62 L170 62 C175 60 178 58 176 54 Z" fill="url(#chGlass)"/>' +
        '<ellipse cx="146" cy="50" rx="11" ry="2.4" transform="rotate(-12 146 50)" fill="rgba(255,255,255,.85)"/>' +
        '<path d="M178 58 C152 49 120 45 96 49" fill="none" stroke="rgba(255,255,255,.45)" stroke-width="1.8" stroke-linecap="round"/>' +
        '<rect x="104" y="50" width="14" height="4.6" rx="2.3" fill="#0a121e" opacity=".7"/>' +
        '<path d="M108 69 C120 71 136 77 152 80 C158 81 158 88 150 88 C132 86 112 82 96 77 Z" fill="#26384c"/>' +
        '<path d="M112 72 C124 74 136 78 148 81" fill="none" stroke="#ffb02e" stroke-width="2.6" stroke-linecap="round"/>' +
        '<rect x="118" y="80" width="28" height="9" rx="4.5" fill="#0a121e"/>' +
        '<circle cx="149" cy="82.5" r="3" fill="#ffd27a"/><circle cx="149" cy="87" r="3" fill="#ffd27a"/>' +
        '<circle cx="166" cy="85" r="7.5" fill="#0a121e"/><circle cx="166" cy="84" r="4" fill="#3e5870"/>' +
        '<rect x="170" y="82.5" width="26" height="5" rx="2.5" fill="#0a121e"/>' +
        '<path d="M196 85 l14 -2 l-2 8 l-12 -1 z" fill="#fff2c0" class="a-zoom"/>' +
        '<path d="M62 66 C66 70 80 76 96 78" fill="none" stroke="#ffb02e" stroke-width="2.8" stroke-linecap="round"/>' +
        '<circle cx="74" cy="60" r="6" fill="rgba(255,255,255,.9)"/><path d="M74 57 l3 6 l-3 -1.6 l-3 1.6 z" fill="#182434"/>' +
        '<path d="M60 60 L40 56 L34 54 L34 64 L42 63 Z" fill="rgba(255,170,70,.85)"/>' +
        '<circle cx="178" cy="67" r="4" fill="#8fe6ff"/>' +
      '</svg>',
    steelranger:
      '<svg viewBox="0 0 240 140" aria-hidden="true">' +
        '<defs>' +
          '<linearGradient id="srSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#203a6e"/><stop offset=".55" stop-color="#ff8a4a"/><stop offset="1" stop-color="#ffe0a0"/></linearGradient>' +
          '<linearGradient id="srGround" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5bb650"/><stop offset="1" stop-color="#1f5527"/></linearGradient>' +
        '</defs>' +
        '<rect x="0" y="0" width="240" height="140" fill="url(#srSky)"/>' +
        '<circle cx="196" cy="38" r="17" fill="#fff3ac"/>' +
        '<circle cx="196" cy="38" r="29" fill="rgba(255,210,120,.35)"/>' +
        '<path d="M0 92 Q30 70 60 84 T120 82 T180 78 T240 86 V140 H0 Z" fill="#3f8a66"/>' +
        '<path d="M0 104 Q40 88 84 98 T160 96 T240 100 V140 H0 Z" fill="#256b43"/>' +
        '<rect x="0" y="118" width="240" height="22" fill="url(#srGround)"/>' +
        '<rect x="0" y="118" width="240" height="3.5" fill="#b0e684"/>' +
        '<g fill="#1d5a38"><ellipse cx="26" cy="70" rx="20" ry="16"/><ellipse cx="44" cy="76" rx="14" ry="11"/><ellipse cx="10" cy="78" rx="13" ry="10"/></g>' +
        '<rect x="22" y="84" width="7" height="36" rx="3.5" fill="#3b2c1c"/>' +
        '<g class="a-bob">' +
          '<path d="M76 118 C72 108 72 96 78 88 C82 82 90 82 93 88 C96 96 96 108 92 118 Z" fill="#1d3058"/>' +
          '<rect x="78" y="92" width="12" height="14" rx="4" fill="#27878a"/>' +
          '<rect x="76" y="108" width="16" height="5" rx="2.5" fill="#141c30"/>' +
          '<circle cx="86" cy="78" r="9.6" fill="#f2c79a"/>' +
          '<path d="M77 76 A9.5 9.5 0 0 1 95 76 L95 70 Q86 62 77 70 Z" fill="#232838"/>' +
          '<path d="M78 74 Q86 70 94 74" fill="none" stroke="#ff3b4a" stroke-width="3.6" stroke-linecap="round"/>' +
          '<path d="M78 76 C66 70 56 78 44 70 C54 82 66 80 78 84 Z" fill="#ff3b4a" class="a-flap"/>' +
          '<path d="M80 104 L80 118 M88 104 L90 118" stroke="#27406e" stroke-width="7" stroke-linecap="round" fill="none"/>' +
          '<rect x="82" y="92" width="34" height="8" rx="4" fill="#161c28"/>' +
          '<rect x="106" y="90" width="8" height="6" rx="2.5" fill="#ffd45a"/>' +
          '<path d="M116 94 L136 90 L136 98 Z" fill="#ffe27a" class="a-zoom"/>' +
        '</g>' +
        '<g class="a-bob d2">' +
          '<path d="M164 118 C160 106 162 94 170 90 C176 88 182 90 184 96 C186 106 184 112 182 118 Z" fill="#9a2f38"/>' +
          '<circle cx="173" cy="84" r="8.6" fill="#f2c79a"/>' +
          '<path d="M164 82 A8.6 8.6 0 0 1 182 82 L182 78 Q173 70 164 78 Z" fill="#5a1a22"/>' +
          '<rect x="150" y="96" width="16" height="6" rx="3" fill="#1c2230"/>' +
        '</g>' +
        '<g class="a-pulse">' +
          '<circle cx="196" cy="86" r="16" fill="rgba(255,200,90,.55)"/>' +
          '<path d="M190 86 l6 -9 l6 9 l-6 9 z" fill="#fff3b0"/>' +
        '</g>' +
        '<rect x="120" y="104" width="22" height="22" rx="4" fill="#d39a54" stroke="#7a4a22" stroke-width="2.5"/>' +
        '<path d="M122 106 L140 124 M140 106 L122 124" stroke="#9a642e" stroke-width="2.5"/>' +
        '<g fill="#ffe27a" class="a-dash"><rect x="142" y="112" width="12" height="3.6" rx="1.8"/><rect x="152" y="116" width="12" height="3.6" rx="1.8"/></g>' +
      '</svg>',
    hydrostrike:
      '<svg viewBox="0 0 240 140" aria-hidden="true">' +
        '<defs>' +
          '<linearGradient id="hsSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b3fc4"/><stop offset=".55" stop-color="#ff7f9e"/><stop offset="1" stop-color="#ffc76b"/></linearGradient>' +
          '<linearGradient id="hsSea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a8be8"/><stop offset="1" stop-color="#0c3f9e"/></linearGradient>' +
        '</defs>' +
        '<rect width="240" height="140" fill="url(#hsSky)"/>' +
        '<circle cx="198" cy="34" r="16" fill="#fff0a8" opacity=".85"/>' +
        '<path d="M0 82 Q30 74 60 82 T120 82 T180 82 T240 82 V140 H0 Z" fill="url(#hsSea)"/>' +
        '<g stroke="#bfe9ff" stroke-width="2" stroke-linecap="round" opacity=".55">' +
          '<path d="M18 104 q14 -5 28 0" class="a-dash"/>' +
          '<path d="M146 118 q14 -5 28 0" class="a-dash d2"/>' +
          '<path d="M196 98 q12 -4 24 0" class="a-dash d3"/>' +
        '</g>' +
        '<g class="a-pulse">' +
          '<ellipse cx="60" cy="100" rx="24" ry="28" fill="none" stroke="#7df3ff" stroke-width="5" opacity=".9"/>' +
        '</g>' +
        '<g class="a-bob">' +
          '<path d="M14 122 q24 -20 58 -16 q-20 12 -58 16 z" fill="#e6f8ff" opacity=".85"/>' +
          '<path d="M94 112 L170 112 L158 126 L100 126 Z" fill="#ff3b6b" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/>' +
          '<path d="M112 112 L122 96 L140 96 L148 112 Z" fill="#ffd23d" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>' +
          '<circle cx="131" cy="86" r="8" fill="#1c2258" stroke="#fff" stroke-width="2"/>' +
          '<path d="M124 110 L128 94 L138 96 L142 110 Z" fill="#2a3a8a" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>' +
          '<path d="M168 104 L192 108" stroke="#7df3ff" stroke-width="4.5" stroke-linecap="round"/>' +
        '</g>' +
        '<g class="a-bob d2">' +
          '<circle cx="210" cy="70" r="8" fill="#ffd23d" stroke="#c98a12" stroke-width="2"/>' +
          '<circle cx="210" cy="70" r="3.2" fill="#fff6c9"/>' +
        '</g>' +
      '</svg>',
    shooter:
      '<svg viewBox="0 0 240 140" aria-hidden="true">' +
        '<g stroke="rgba(255,255,255,.6)" stroke-width="3" stroke-linecap="round">' +
          '<line x1="20" y1="20" x2="60" y2="20" class="a-dash"/>' +
          '<line x1="170" y1="28" x2="220" y2="28" class="a-dash d2"/>' +
          '<line x1="12" y1="112" x2="52" y2="112" class="a-dash d3"/>' +
          '<line x1="180" y1="118" x2="228" y2="118" class="a-dash"/>' +
        '</g>' +
        '<g class="a-bob">' +
          '<path d="M120 16 L138 58 L176 76 L138 74 L132 108 L120 96 L108 108 L102 74 L64 76 L102 58 Z" fill="#7cc4ea" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/>' +
          '<path d="M120 22 L128 58 L120 96 L112 58 Z" fill="#eefdff"/>' +
          '<ellipse cx="120" cy="52" rx="6" ry="10" fill="#1b6fb5" stroke="#fff" stroke-width="1.5"/>' +
          '<path d="M112 100 L120 132 L128 100 Z" fill="#ffc83d" class="a-flame"/>' +
          '<path d="M116 100 L120 120 L124 100 Z" fill="#fff6c2" class="a-flame"/>' +
        '</g>' +
        '<g fill="#7df3ff">' +
          '<rect x="104" y="10" width="5" height="18" rx="2.5" class="a-zoom"/>' +
          '<rect x="131" y="10" width="5" height="18" rx="2.5" class="a-zoom d2"/>' +
          '<rect x="118" y="0" width="5" height="16" rx="2.5" class="a-zoom d3"/>' +
        '</g>' +
        '<g class="a-bob d2">' +
          '<path d="M46 62 l18 8 -18 8 4 -8z" fill="#ff6a3d" stroke="#fff" stroke-width="1.5"/>' +
          '<circle cx="52" cy="70" r="3" fill="#ffe27a"/>' +
        '</g>' +
        '<circle cx="198" cy="84" r="9" fill="#ff3fd8" opacity=".9" class="a-pulse"/>' +
        '<circle cx="198" cy="84" r="4" fill="#fff"/>' +
      '</svg>',
    word:
      '<svg viewBox="0 0 240 140" aria-hidden="true">' +
        '<g stroke="rgba(255,255,255,.6)" stroke-width="3" stroke-linecap="round">' +
          '<line x1="14" y1="26" x2="48" y2="26" class="a-dash"/>' +
          '<line x1="190" y1="112" x2="228" y2="112" class="a-dash d2"/>' +
        '</g>' +
        '<g class="a-bob">' +
          '<rect x="26" y="44" width="48" height="54" rx="10" fill="#fff" stroke="#8f9cff" stroke-width="3"/>' +
          '<text x="50" y="82" text-anchor="middle" font-size="32" font-weight="900" fill="#1c2258" font-family="sans-serif">가</text>' +
        '</g>' +
        '<g class="a-bob d2">' +
          '<rect x="84" y="34" width="48" height="54" rx="10" fill="#fff6c2" stroke="#ff9f1c" stroke-width="3"/>' +
          '<text x="108" y="72" text-anchor="middle" font-size="32" font-weight="900" fill="#1c2258" font-family="sans-serif">나</text>' +
        '</g>' +
        '<g class="a-bob d3">' +
          '<rect x="142" y="44" width="48" height="54" rx="10" fill="#fff" stroke="#8f9cff" stroke-width="3"/>' +
          '<text x="166" y="82" text-anchor="middle" font-size="32" font-weight="900" fill="#1c2258" font-family="sans-serif">다</text>' +
        '</g>' +
        '<g class="a-pulse">' +
          '<circle cx="108" cy="92" r="10" fill="#22c55e" stroke="#fff" stroke-width="2.5"/>' +
          '<path d="M102 92 l4 5 9 -10" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
        '</g>' +
        '<path d="M196 40 l6 12 13 2 -9 9 2 13 -12 -6 -12 6 2 -13 -9 -9 13 -2z" fill="#ffc83d" class="a-spin"/>' +
        '<g class="a-bob d2"><circle cx="36" cy="116" r="6" fill="#ff8fa3"/><rect x="34" y="120" width="4" height="12" rx="2" fill="#fff"/></g>' +
      '</svg>',
    mines:
      '<svg viewBox="0 0 240 140" aria-hidden="true">' +
        '<g stroke="rgba(255,255,255,.6)" stroke-width="3" stroke-linecap="round">' +
          '<line x1="10" y1="30" x2="42" y2="30" class="a-dash"/>' +
          '<line x1="200" y1="24" x2="232" y2="24" class="a-dash d2"/>' +
        '</g>' +
        '<g class="a-bob">' +
          '<ellipse cx="120" cy="104" rx="72" ry="14" fill="rgba(10,20,60,.25)"/>' +
          '<circle cx="120" cy="64" r="36" fill="#3b4254" stroke="#fff" stroke-width="3"/>' +
          '<ellipse cx="108" cy="50" rx="12" ry="8" fill="rgba(255,255,255,.35)" transform="rotate(-25 108 50)"/>' +
          '<rect x="114" y="24" width="12" height="10" rx="3" fill="#ffc83d"/>' +
          '<path d="M126 26 q16 -16 24 -2" stroke="#ffc83d" stroke-width="4" fill="none" stroke-linecap="round" class="a-drift"/>' +
          '<circle cx="152" cy="24" r="6" fill="#fff3c4" class="a-pulse"/>' +
          '<circle cx="152" cy="24" r="11" fill="none" stroke="#ffc83d" stroke-width="2" class="a-pulse"/>' +
        '</g>' +
        '<g class="a-bob d2">' +
          '<rect x="24" y="72" width="40" height="40" rx="8" fill="#e4e9ff" stroke="#fff" stroke-width="2.5"/>' +
          '<rect x="24" y="80" width="40" height="24" rx="6" fill="#c7d2ff"/>' +
          '<path d="M44 78 v24 M34 88 h22" stroke="#8f9cff" stroke-width="2"/>' +
          '<path d="M40 60 v28 M40 60 l14 5 -14 5" stroke="#ff4d6d" stroke-width="4" fill="#ff4d6d" stroke-linejoin="round"/>' +
        '</g>' +
        '<g class="a-bob d3">' +
          '<rect x="176" y="76" width="40" height="40" rx="8" fill="#e4e9ff" stroke="#fff" stroke-width="2.5"/>' +
          '<rect x="176" y="84" width="40" height="24" rx="6" fill="#c7d2ff"/>' +
          '<path d="M196 82 v24 M186 92 h22" stroke="#8f9cff" stroke-width="2"/>' +
        '</g>' +
      '</svg>',
    maze:
      '<svg viewBox="0 0 240 140" aria-hidden="true">' +
        '<g stroke="rgba(255,255,255,.6)" stroke-width="3" stroke-linecap="round">' +
          '<line x1="8" y1="32" x2="40" y2="32" class="a-dash"/>' +
          '<line x1="198" y1="26" x2="232" y2="26" class="a-dash d2"/>' +
        '</g>' +
        '<rect x="24" y="52" width="34" height="34" rx="6" fill="#b45309" stroke="#fff" stroke-width="2"/>' +
        '<rect x="24" y="60" width="34" height="22" fill="#d97706" opacity=".7"/>' +
        '<rect x="180" y="76" width="34" height="34" rx="6" fill="#b45309" stroke="#fff" stroke-width="2"/>' +
        '<rect x="180" y="84" width="34" height="22" fill="#d97706" opacity=".7"/>' +
        '<g class="a-bob d2">' +
          '<circle cx="72" cy="108" r="15" fill="#3b4254" stroke="#fff" stroke-width="2.5"/>' +
          '<circle cx="76" cy="102" r="4" fill="#fff3c4" class="a-pulse"/>' +
        '</g>' +
        '<path d="M104 106 l8 -14 6 12 14 -8 -6 14 14 4 -16 6 6 12 -14 -6 -8 12 -4 -14 -14 2 10 -10 -8 -10z" fill="#ffc83d" stroke="#fff" stroke-width="1.5" class="a-pulse"/>' +
        '<g class="a-bob">' +
          '<circle cx="150" cy="72" r="24" fill="rgba(10,20,60,.2)"/>' +
          '<circle cx="150" cy="68" r="21" fill="#22e3ff" stroke="#fff" stroke-width="3"/>' +
          '<circle cx="143" cy="64" r="3.5" fill="#0a1a2a"/><circle cx="158" cy="64" r="3.5" fill="#0a1a2a"/>' +
          '<rect x="166" y="62" width="30" height="10" rx="5" fill="#ffc83d" stroke="#fff" stroke-width="1.5"/>' +
          '<circle cx="198" cy="67" r="7" fill="#fff3c4" class="a-pulse"/>' +
        '</g>' +
        '<path d="M150 16 l4 9 10 1 -7 7 2 10 -9 -5 -9 5 2 -10 -7 -7 10 -1z" fill="#ffe27a" class="a-spin"/>' +
      '</svg>',
    racing:
      '<svg viewBox="0 0 240 140" aria-hidden="true">' +
        '<path d="M96 140 L144 140 L128 54 L112 54 Z" fill="#2a2f55" stroke="#fff" stroke-width="2"/>' +
        '<path d="M120 56 L121 140" stroke="#ffe27a" stroke-width="3" stroke-dasharray="10 8"/>' +
        '<path d="M70 140 L92 140 L112 56 L106 56 Z" fill="#39d98a" opacity=".6"/>' +
        '<path d="M148 140 L170 140 L134 56 L128 56 Z" fill="#39d98a" opacity=".6"/>' +
        '<g stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".8">' +
          '<line x1="16" y1="52" x2="62" y2="52" class="a-dash"/>' +
          '<line x1="8" y1="76" x2="50" y2="76" class="a-dash d2"/>' +
          '<line x1="176" y1="46" x2="226" y2="46" class="a-dash d3"/>' +
          '<line x1="190" y1="80" x2="232" y2="80" class="a-dash"/>' +
        '</g>' +
        '<g class="a-bob">' +
          '<ellipse cx="120" cy="116" rx="62" ry="11" fill="rgba(10,20,60,.3)"/>' +
          '<path d="M62 94 q6 -24 34 -28 l12 -16 h26 l10 16 q26 6 32 28 z" fill="#ff4d5d" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>' +
          '<path d="M96 80 l8 -14 h14 l8 14 z" fill="#9fe8ff" stroke="#fff" stroke-width="1.5"/>' +
          '<rect x="70" y="94" width="98" height="10" rx="5" fill="#c81f3a"/>' +
          '<circle cx="80" cy="108" r="13" fill="#1c2258" stroke="#fff" stroke-width="3"/>' +
          '<circle cx="160" cy="108" r="13" fill="#1c2258" stroke="#fff" stroke-width="3"/>' +
          '<circle cx="80" cy="108" r="5" fill="#c8d2ee"/><circle cx="160" cy="108" r="5" fill="#c8d2ee"/>' +
          '<rect x="66" y="86" width="16" height="7" rx="3" fill="#ffe27a" class="a-pulse"/>' +
          '<rect x="158" y="86" width="16" height="7" rx="3" fill="#ffe27a" class="a-pulse"/>' +
        '</g>' +
        '<g class="a-bob d2">' +
          '<rect x="26" y="96" width="30" height="20" rx="5" fill="#3f8cff" stroke="#fff" stroke-width="2"/>' +
          '<circle cx="38" cy="98" r="3" fill="#fff"/><circle cx="46" cy="98" r="3" fill="#fff"/>' +
        '</g>' +
        '<g class="a-drift">' +
          '<rect x="212" y="52" width="4" height="44" fill="#fff"/>' +
          '<rect x="216" y="54" width="9" height="9" fill="#fff"/><rect x="225" y="54" width="9" height="9" fill="#1c2258"/>' +
          '<rect x="216" y="63" width="9" height="9" fill="#1c2258"/><rect x="225" y="63" width="9" height="9" fill="#fff"/>' +
          '<rect x="216" y="72" width="9" height="9" fill="#fff"/><rect x="225" y="72" width="9" height="9" fill="#1c2258"/>' +
        '</g>' +
      '</svg>',
    spot:
      '<svg viewBox="0 0 240 140" aria-hidden="true">' +
        '<g stroke="rgba(255,255,255,.6)" stroke-width="3" stroke-linecap="round">' +
          '<line x1="12" y1="24" x2="40" y2="24" class="a-dash"/>' +
          '<line x1="204" y1="120" x2="232" y2="120" class="a-dash d2"/>' +
        '</g>' +
        '<g class="a-bob">' +
          '<rect x="18" y="38" width="88" height="64" rx="10" fill="#bff0ff" stroke="#fff" stroke-width="3"/>' +
          '<circle cx="40" cy="58" r="10" fill="#ffe27a"/>' +
          '<path d="M24 92 l22 -22 14 14 12 -10 20 18z" fill="#34d399"/>' +
          '<circle cx="82" cy="60" r="7" fill="#ff4d5d" class="a-pulse"/>' +
        '</g>' +
        '<g class="a-bob d2">' +
          '<rect x="134" y="38" width="88" height="64" rx="10" fill="#ffe4f4" stroke="#fff" stroke-width="3"/>' +
          '<circle cx="156" cy="58" r="10" fill="#ffe27a"/>' +
          '<path d="M140 92 l22 -22 14 14 12 -10 20 18z" fill="#34d399"/>' +
          '<path d="M198 52 l4 8 9 1 -6 6 2 9 -9 -4 -8 4 1 -9 -6 -6 9 -1z" fill="#ff3fd8" class="a-spin"/>' +
        '</g>' +
        '<g class="a-bob d3">' +
          '<circle cx="150" cy="90" r="24" fill="rgba(255,255,255,.25)" stroke="#ffb020" stroke-width="6"/>' +
          '<line x1="167" y1="107" x2="192" y2="128" stroke="#ffb020" stroke-width="8" stroke-linecap="round"/>' +
          '<circle cx="143" cy="83" r="6" fill="#fff"/>' +
        '</g>' +
        '<text x="106" y="28" text-anchor="middle" font-size="26" font-weight="900" fill="#fff" font-family="sans-serif" class="a-pulse">?</text>' +
      '</svg>',
    action:
      '<svg viewBox="0 0 240 140" aria-hidden="true">' +
        '<g stroke="rgba(255,255,255,.55)" stroke-width="3" stroke-linecap="round">' +
          '<line x1="8" y1="30" x2="38" y2="30" class="a-dash"/>' +
          '<line x1="200" y1="22" x2="232" y2="22" class="a-dash d2"/>' +
          '<line x1="14" y1="112" x2="46" y2="112" class="a-dash d3"/>' +
        '</g>' +
        '<g opacity=".55">' +
          '<path d="M0 96 L34 66 L60 96 Z" fill="#2b3f7a"/>' +
          '<path d="M40 96 L74 58 L108 96 Z" fill="#1f2f60"/>' +
          '<rect x="96" y="52" width="62" height="44" rx="4" fill="#3a4a7a"/>' +
          '<path d="M92 52 L127 38 L162 52 Z" fill="#7d8fc4"/>' +
          '<rect x="104" y="66" width="12" height="14" rx="2" fill="#121a33"/>' +
          '<rect x="124" y="66" width="12" height="14" rx="2" fill="#121a33"/>' +
          '<rect x="144" y="66" width="12" height="14" rx="2" fill="#121a33"/>' +
          '<rect x="176" y="40" width="18" height="56" rx="3" fill="#3a4a7a"/>' +
          '<path d="M172 40 L185 28 L198 40 Z" fill="#7d8fc4"/>' +
        '</g>' +
        '<rect x="0" y="118" width="240" height="22" fill="#20305c" opacity=".8"/>' +
        '<g class="a-bob">' +
          '<ellipse cx="112" cy="122" rx="30" ry="6" fill="rgba(0,0,0,.35)"/>' +
          '<rect x="100" y="84" width="24" height="30" rx="10" fill="#1f2a5c" stroke="#fff" stroke-width="2.5"/>' +
          '<rect x="96" y="72" width="32" height="18" rx="9" fill="#2f3f86" stroke="#fff" stroke-width="2"/>' +
          '<circle cx="112" cy="62" r="14" fill="#f3c99b" stroke="#fff" stroke-width="2.5"/>' +
          '<rect x="98" y="56" width="28" height="8" rx="4" fill="#1f2a5c"/>' +
          '<circle cx="118" cy="64" r="2.6" fill="#12203a"/>' +
          '<path d="M96 52 q-18 -6 -26 2" stroke="#e8365d" stroke-width="7" fill="none" stroke-linecap="round" class="a-flame"/>' +
          '<rect x="88" y="96" width="10" height="26" rx="4" fill="#2f3f86"/>' +
          '<rect x="126" y="96" width="10" height="26" rx="4" fill="#2f3f86"/>' +
          '<path d="M124 86 l30 -16" stroke="#bff4ff" stroke-width="6" stroke-linecap="round"/>' +
          '<path d="M124 86 l16 -30" stroke="#dff6ff" stroke-width="4" stroke-linecap="round"/>' +
        '</g>' +
        '<g class="a-pulse">' +
          '<path d="M138 60 a30 30 0 0 1 -4 34" fill="none" stroke="#7df3ff" stroke-width="5" stroke-linecap="round"/>' +
          '<path d="M150 52 a42 42 0 0 1 -6 48" fill="none" stroke="#ff5ad8" stroke-width="3.5" stroke-linecap="round"/>' +
        '</g>' +
        '<g class="a-bob d2">' +
          '<rect x="196" y="92" width="22" height="26" rx="6" fill="#a33131" stroke="#fff" stroke-width="2"/>' +
          '<circle cx="207" cy="88" r="8" fill="#e8c39a" stroke="#fff" stroke-width="2"/>' +
          '<path d="M207 100 v14" stroke="#ffe27a" stroke-width="3"/>' +
        '</g>' +
        '<path d="M36 44 l5 11 12 1 -9 8 2 12 -10 -6 -10 6 2 -12 -9 -8 12 -1z" fill="#ffe27a" class="a-spin"/>' +
      '</svg>',
    crowd:
      '<svg viewBox="0 0 240 140" aria-hidden="true">' +
        '<g stroke="rgba(255,255,255,.55)" stroke-width="3" stroke-linecap="round">' +
          '<line x1="10" y1="18" x2="42" y2="18" class="a-dash"/>' +
          '<line x1="198" y1="16" x2="230" y2="16" class="a-dash d2"/>' +
        '</g>' +
        '<path d="M0 104 q60 -14 120 0 q60 14 120 0 v36 h-240z" fill="#3f8f4a" opacity=".9"/>' +
        '<path d="M84 140 L96 98 L144 98 L156 140 Z" fill="#c2b79c" opacity=".92"/>' +
        '<g class="a-bob">' +
          '<rect x="26" y="46" width="12" height="48" rx="4" fill="#3f86ff" stroke="#fff" stroke-width="2.5"/>' +
          '<rect x="74" y="46" width="12" height="48" rx="4" fill="#3f86ff" stroke="#fff" stroke-width="2.5"/>' +
          '<rect x="20" y="34" width="72" height="24" rx="8" fill="#2a6fe0" stroke="#fff" stroke-width="2.5"/>' +
          '<text x="56" y="52" text-anchor="middle" font-size="18" font-weight="900" fill="#fff" font-family="sans-serif">+15</text>' +
        '</g>' +
        '<g class="a-bob d2">' +
          '<rect x="150" y="46" width="12" height="48" rx="4" fill="#d84456" stroke="#fff" stroke-width="2.5"/>' +
          '<rect x="198" y="46" width="12" height="48" rx="4" fill="#d84456" stroke="#fff" stroke-width="2.5"/>' +
          '<rect x="144" y="34" width="72" height="24" rx="8" fill="#b52c3c" stroke="#fff" stroke-width="2.5"/>' +
          '<text x="180" y="52" text-anchor="middle" font-size="18" font-weight="900" fill="#fff" font-family="sans-serif">−10</text>' +
        '</g>' +
        '<g class="a-bob d3">' +
          '<path d="M108 26 l6 -20 6 13 6 -19 6 19 6 -13 6 20 z" fill="#ffc83d" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>' +
          '<rect x="106" y="24" width="46" height="7" rx="3.5" fill="#ffe27a" stroke="#fff" stroke-width="1.6"/>' +
        '</g>' +
        '<g class="a-pulse">' +
          '<rect x="90" y="36" width="60" height="24" rx="12" fill="#12245c" stroke="#ffe27a" stroke-width="2.5"/>' +
          '<text x="120" y="54" text-anchor="middle" font-size="16" font-weight="900" fill="#ffffff" font-family="sans-serif">248</text>' +
        '</g>' +
        '<g class="a-bob">' +
          '<rect x="86" y="92" width="13" height="18" rx="4" fill="#3768de" stroke="#fff" stroke-width="1.8"/>' +
          '<circle cx="92" cy="87" r="5.5" fill="#f0c8a0" stroke="#fff" stroke-width="1.5"/>' +
          '<path d="M100 103 l9 -15" stroke="#ffe9a8" stroke-width="2.6" stroke-linecap="round"/>' +
        '</g>' +
        '<g class="a-bob d2">' +
          '<rect x="106" y="96" width="14" height="20" rx="4" fill="#2f5fd0" stroke="#fff" stroke-width="1.8"/>' +
          '<circle cx="113" cy="91" r="6" fill="#f0c8a0" stroke="#fff" stroke-width="1.5"/>' +
          '<path d="M122 108 l9 -17" stroke="#ffe9a8" stroke-width="2.6" stroke-linecap="round"/>' +
        '</g>' +
        '<g class="a-bob d3">' +
          '<rect x="128" y="93" width="13" height="18" rx="4" fill="#3f74e8" stroke="#fff" stroke-width="1.8"/>' +
          '<circle cx="134" cy="88" r="5.5" fill="#f0c8a0" stroke="#fff" stroke-width="1.5"/>' +
          '<path d="M142 104 l9 -15" stroke="#ffe9a8" stroke-width="2.6" stroke-linecap="round"/>' +
        '</g>' +
        '<g class="a-bob d2">' +
          '<rect x="148" y="99" width="12" height="17" rx="4" fill="#2854bc" stroke="#fff" stroke-width="1.8"/>' +
          '<circle cx="154" cy="94" r="5" fill="#f0c8a0" stroke="#fff" stroke-width="1.5"/>' +
        '</g>' +
        '<path d="M212 96 l4 9 10 1 -7 7 2 10 -9 -5 -9 5 2 -10 -7 -7 10 -1z" fill="#ffe27a" class="a-spin"/>' +
      '</svg>',
    sled:
      '<svg viewBox="0 0 240 140" aria-hidden="true">' +
        '<g fill="#fff">' +
          '<circle cx="30" cy="24" r="3" class="a-bob"/><circle cx="70" cy="16" r="2.2" class="a-bob d2"/>' +
          '<circle cx="200" cy="30" r="3" class="a-bob d3"/><circle cx="220" cy="66" r="2" class="a-bob d2"/>' +
          '<circle cx="16" cy="70" r="2.4" class="a-bob d3"/>' +
        '</g>' +
        '<g stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".8">' +
          '<line x1="12" y1="48" x2="48" y2="48" class="a-dash"/>' +
          '<line x1="192" y1="46" x2="230" y2="46" class="a-dash d2"/>' +
        '</g>' +
        '<path d="M0 122 q60 -16 120 0 q60 16 120 0 v18 h-240z" fill="#eaf3ff" opacity=".85"/>' +
        '<g class="a-bob">' +
          '<ellipse cx="120" cy="118" rx="72" ry="11" fill="rgba(20,40,90,.28)"/>' +
          '<path d="M58 104 h104 q14 0 12 -14" stroke="#c98a3a" stroke-width="7" fill="none" stroke-linecap="round"/>' +
          '<rect x="56" y="86" width="108" height="20" rx="9" fill="#ff4d5d" stroke="#fff" stroke-width="2.5"/>' +
          '<path d="M96 70 q-22 -8 -14 -26" stroke="#d98f3a" stroke-width="9" fill="none" stroke-linecap="round"/>' +
          '<ellipse cx="112" cy="64" rx="26" ry="28" fill="#f2b45e" stroke="#fff" stroke-width="2.5"/>' +
          '<ellipse cx="128" cy="66" rx="12" ry="17" fill="#fff3dc"/>' +
          '<circle cx="140" cy="42" r="21" fill="#f2b45e" stroke="#fff" stroke-width="2.5"/>' +
          '<path d="M124 26 l-2 -20 16 14 z" fill="#d98f3a" stroke="#fff" stroke-width="1.5"/>' +
          '<path d="M150 24 l10 -18 4 20 z" fill="#d98f3a" stroke="#fff" stroke-width="1.5"/>' +
          '<ellipse cx="156" cy="48" rx="14" ry="11" fill="#fff3dc"/>' +
          '<ellipse cx="168" cy="44" rx="4.5" ry="3.5" fill="#1a1020"/>' +
          '<circle cx="146" cy="38" r="3.5" fill="#1a1020"/>' +
          '<rect x="118" y="58" width="30" height="9" rx="4.5" fill="#ff4d5d"/>' +
          '<path d="M120 62 q-18 6 -26 -2" stroke="#ff4d5d" stroke-width="7" fill="none" stroke-linecap="round" class="a-flame"/>' +
        '</g>' +
        '<g class="a-bob d3">' +
          '<rect x="190" y="86" width="24" height="22" rx="4" fill="#ffc83d" stroke="#fff" stroke-width="2"/>' +
          '<rect x="199" y="86" width="6" height="22" fill="#ff4d6d"/>' +
          '<rect x="190" y="94" width="24" height="6" fill="#ff4d6d"/>' +
        '</g>' +
        '<path d="M34 100 l8 -8 8 8 -8 8z" fill="#bff0ff" class="a-spin"/>' +
      '</svg>',
    blade:
        '<svg viewBox="0 0 240 140" aria-hidden="true">' +
        '<g stroke="rgba(255,255,255,.6)" stroke-width="3" stroke-linecap="round">' +
        '<line x1="10" y1="28" x2="44" y2="28" class="a-dash"/>' +
        '<line x1="196" y1="22" x2="232" y2="22" class="a-dash d2"/>' +
        '<line x1="14" y1="114" x2="48" y2="114" class="a-dash d3"/>' +
        '</g>' +
        '<ellipse cx="120" cy="108" rx="86" ry="16" fill="rgba(10,20,60,.22)"/>' +
        '<ellipse cx="120" cy="86" rx="62" ry="26" fill="none" stroke="rgba(125,243,255,.55)" stroke-width="2.5" stroke-dasharray="8 7" class="a-spin"/>' +
        '<g class="a-bob">' +
        '<rect x="106" y="72" width="28" height="34" rx="11" fill="#2f3f86" stroke="#fff" stroke-width="2.5"/>' +
        '<rect x="101" y="66" width="38" height="12" rx="6" fill="#ffc83d" stroke="#fff" stroke-width="1.6"/>' +
        '<circle cx="120" cy="54" r="15" fill="#f3c99b" stroke="#fff" stroke-width="2.5"/>' +
        '<path d="M105 50 a15 15 0 0 1 30 0 z" fill="#dff6ff" stroke="#fff" stroke-width="2"/>' +
        '<path d="M120 36 q3 -14 10 -16" stroke="#e8365d" stroke-width="5" fill="none" stroke-linecap="round"/>' +
        '<circle cx="114" cy="55" r="2.4" fill="#12203a"/><circle cx="126" cy="55" r="2.4" fill="#12203a"/>' +
        '<rect x="108" y="100" width="9" height="14" rx="4" fill="#1f2a5c"/>' +
        '<rect x="123" y="100" width="9" height="14" rx="4" fill="#1f2a5c"/>' +
        '</g>' +
        '<g class="a-spin">' +
        '<path d="M182 84 l5 9 -5 9 -4 -9z" fill="#bff4ff" stroke="#fff" stroke-width="1.6"/>' +
        '<path d="M58 84 l-5 9 5 9 4 -9z" fill="#bff4ff" stroke="#fff" stroke-width="1.6"/>' +
        '</g>' +
        '<g class="a-spin d2">' +
        '<path d="M120 44 l23 12 -23 12 -3 -12z" fill="#dff9ff" stroke="#fff" stroke-width="2"/>' +
        '<rect x="134" y="54" width="10" height="4" rx="2" fill="#ffc83d"/>' +
        '</g>' +
        '<g class="a-spin d3">' +
        '<path d="M120 120 l-23 -11 23 -12 3 12z" fill="#dff9ff" stroke="#fff" stroke-width="2"/>' +
        '<rect x="96" y="106" width="10" height="4" rx="2" fill="#ffc83d"/>' +
        '</g>' +
        '<g class="a-bob d2">' +
        '<ellipse cx="46" cy="98" rx="13" ry="11" fill="#46dd7d" stroke="#fff" stroke-width="2.4"/>' +
        '<circle cx="41" cy="96" r="2.2" fill="#123"/><circle cx="51" cy="96" r="2.2" fill="#123"/>' +
        '</g>' +
        '<g class="a-bob d3">' +
        '<ellipse cx="196" cy="100" rx="12" ry="10" fill="#d8526b" stroke="#fff" stroke-width="2.2"/>' +
        '<path d="M188 92 l-3 -7 6 3z M204 92 l3 -7 -6 3z M196 88 l0 -8" stroke="#ffd0d8" stroke-width="2.4" fill="#ffd0d8" stroke-linejoin="round"/>' +
        '<circle cx="192" cy="99" r="2" fill="#fff"/><circle cx="200" cy="99" r="2" fill="#fff"/>' +
        '</g>' +
        '<path d="M212 52 l4 9 10 1 -7 7 2 10 -9 -5 -9 5 2 -10 -7 -7 10 -1z" fill="#ffe27a" class="a-spin"/>' +
        '<path d="M30 56 l3 7 8 1 -6 5 2 8 -7 -4 -7 4 2 -8 -6 -5 8 -1z" fill="#7df3ff" class="a-pulse"/>' +
        '</svg>',
    rescue:
      '<svg viewBox="0 0 240 140" aria-hidden="true">' +
        '<defs>' +
          '<linearGradient id="rsSky" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0" stop-color="#4d2536"/><stop offset="1" stop-color="#22101c"/>' +
          '</linearGradient>' +
          '<linearGradient id="rsRuby" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0" stop-color="#ffb3bd"/><stop offset=".45" stop-color="#ff4d63"/><stop offset="1" stop-color="#8f0a24"/>' +
          '</linearGradient>' +
          '<linearGradient id="rsGold" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0" stop-color="#fff7c0"/><stop offset=".5" stop-color="#ffc83d"/><stop offset="1" stop-color="#b8760a"/>' +
          '</linearGradient>' +
          '<linearGradient id="rsDress" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0" stop-color="#ffa6dc"/><stop offset=".5" stop-color="#d977e2"/><stop offset="1" stop-color="#7b46cf"/>' +
          '</linearGradient>' +
          '<linearGradient id="rsHair" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0" stop-color="#8a4a2e"/><stop offset="1" stop-color="#43200f"/>' +
          '</linearGradient>' +
        '</defs>' +
        '<rect width="240" height="140" rx="10" fill="url(#rsSky)"/>' +
        '<g stroke="rgba(0,0,0,.28)" stroke-width="1">' +
          '<path d="M0 20h240M0 40h240M0 60h240M0 80h240"/>' +
        '</g>' +
        '<g stroke="rgba(255,255,255,.55)" stroke-width="3" stroke-linecap="round">' +
          '<line x1="12" y1="26" x2="44" y2="26" class="a-dash"/>' +
          '<line x1="196" y1="20" x2="228" y2="20" class="a-dash d2"/>' +
        '</g>' +
        /* 위기 구덩이 + 자갈 더미 */
        '<rect x="150" y="14" width="80" height="106" rx="6" fill="#160b12" stroke="#8a6b3e" stroke-width="2"/>' +
        '<g class="a-bob d2">' +
          '<path d="M156 118 L162 76 Q176 58 194 62 Q214 66 220 84 L224 118 Z" fill="#6a5942" stroke="#3a2f22" stroke-width="1.5"/>' +
          '<circle cx="170" cy="86" r="7" fill="#c2b193" stroke="#4e4132" stroke-width="1.2"/>' +
          '<circle cx="188" cy="76" r="8" fill="#e6d8bc" stroke="#4e4132" stroke-width="1.2"/>' +
          '<circle cx="205" cy="90" r="7.5" fill="#c2b193" stroke="#4e4132" stroke-width="1.2"/>' +
          '<circle cx="178" cy="104" r="6" fill="#9a8a70" stroke="#4e4132" stroke-width="1.2"/>' +
          '<circle cx="200" cy="108" r="6.5" fill="#c2b193" stroke="#4e4132" stroke-width="1.2"/>' +
          '<circle cx="214" cy="104" r="5" fill="#9a8a70" stroke="#4e4132" stroke-width="1.2"/>' +
        '</g>' +
        /* 공주 (티아라 · 긴 머리 · 분홍/보라 드레스) */
        '<g class="a-bob">' +
          '<ellipse cx="76" cy="118" rx="22" ry="4.8" fill="rgba(0,0,0,.4)"/>' +
          '<path d="M64 76 Q56 92 61 112 L91 112 Q96 92 88 76 Z" fill="url(#rsHair)"/>' +
          '<path d="M68 84 L84 84 Q86.5 90 85 95 Q96 106 98.5 115 Q88 119 76 117 Q64 119 53.5 115 Q56 106 67 95 Q65.5 90 68 84 Z" fill="url(#rsDress)" stroke="rgba(255,255,255,.65)" stroke-width="1"/>' +
          '<path d="M56 114 Q66 116.5 76 114.5 Q86 116.5 96 114" fill="none" stroke="#fff0fa" stroke-width="1.6" stroke-linecap="round"/>' +
          '<rect x="66.5" y="94" width="19" height="4.2" rx="2.1" fill="#ffd24d"/>' +
          '<path d="M76 96.2 l-4 -3.4 0 6.8 z" fill="#ff7fbf"/><path d="M76 96.2 l4 -3.4 0 6.8 z" fill="#ff7fbf"/>' +
          '<circle cx="76" cy="96.2" r="1.7" fill="#ffe98a"/>' +
          '<circle cx="66" cy="86" r="5.2" fill="#ff9ad6" stroke="#fff" stroke-width="1"/>' +
          '<circle cx="86" cy="86" r="5.2" fill="#ff9ad6" stroke="#fff" stroke-width="1"/>' +
          '<path d="M67 88 L72.5 94 M85 88 L79.5 94" stroke="#f9d3b4" stroke-width="3.6" stroke-linecap="round"/>' +
          '<circle cx="72.8" cy="95" r="2.4" fill="#f9d3b4"/><circle cx="79.2" cy="95" r="2.4" fill="#f9d3b4"/>' +
          '<circle cx="76" cy="80" r="11" fill="#f9d3b4"/>' +
          '<path d="M65 80 A11 11 0 0 1 87 80 Q83 76 80 78 Q76 75 72.5 78 Q68.5 76 65 80 Z" fill="url(#rsHair)"/>' +
          '<path d="M65 80 Q63 86 66 91 Q68 86 67.5 79 Z" fill="url(#rsHair)"/>' +
          '<path d="M87 80 Q89 86 86 91 Q84 86 84.5 79 Z" fill="url(#rsHair)"/>' +
          '<circle cx="70.5" cy="84" r="2.4" fill="rgba(255,130,150,.4)"/><circle cx="81.5" cy="84" r="2.4" fill="rgba(255,130,150,.4)"/>' +
          '<ellipse cx="72.4" cy="80.3" rx="2.5" ry="2.9" fill="#fff"/><ellipse cx="79.6" cy="80.3" rx="2.5" ry="2.9" fill="#fff"/>' +
          '<circle cx="72.4" cy="80.6" r="1.6" fill="#7b3fa8"/><circle cx="79.6" cy="80.6" r="1.6" fill="#7b3fa8"/>' +
          '<circle cx="72.4" cy="80.6" r="0.9" fill="#2a1220"/><circle cx="79.6" cy="80.6" r="0.9" fill="#2a1220"/>' +
          '<circle cx="71.8" cy="79.8" r="0.55" fill="#fff"/><circle cx="79" cy="79.8" r="0.55" fill="#fff"/>' +
          '<path d="M69.5 76.6 L73.2 75.4 M82.5 76.6 L78.8 75.4" stroke="#5a2f1c" stroke-width="1.1" stroke-linecap="round"/>' +
          '<ellipse cx="76" cy="86.4" rx="1.5" ry="2" fill="#8a3040"/>' +
          '<path d="M68 72 L69 66 Q71.5 68.5 72.8 65.5 L76 60.5 L79.2 65.5 Q80.5 68.5 83 66 L84 72 Z" fill="url(#rsGold)" stroke="#fff" stroke-width=".8" stroke-linejoin="round"/>' +
          '<rect x="67.7" y="70.7" width="16.6" height="3.2" rx="1.6" fill="#ffe98a"/>' +
          '<circle cx="76" cy="72.3" r="1.5" fill="#ff5fa2"/><circle cx="71" cy="72.3" r="1" fill="#69c8ff"/><circle cx="81" cy="72.3" r="1" fill="#69c8ff"/>' +
          '<circle cx="76" cy="59.9" r="1" fill="#fffbe6"/>' +
        '</g>' +
        /* 매치3 보석 3개 */
        '<g class="a-pulse">' +
          '<rect x="40" y="112" width="26" height="22" rx="5" fill="#2c2038" stroke="#5a4670" stroke-width="1.5"/>' +
          '<path d="M53 115 l8 5 0 10 -8 4 -8 -4 0 -10 z" fill="url(#rsRuby)" stroke="#fff" stroke-width="1"/>' +
        '</g>' +
        '<g class="a-bob d3">' +
          '<rect x="70" y="112" width="26" height="22" rx="5" fill="#2c2038" stroke="#5a4670" stroke-width="1.5"/>' +
          '<path d="M83 114 l7 3 0 9 -7 7 -7 -7 0 -9 z" fill="#4fa8f0" stroke="#dff2ff" stroke-width="1"/>' +
          '<path d="M83 118 v10 M79 122 h8" stroke="#ffe27a" stroke-width="2"/>' +
        '</g>' +
        '<g class="a-pulse d2">' +
          '<rect x="100" y="112" width="26" height="22" rx="5" fill="#2c2038" stroke="#5a4670" stroke-width="1.5"/>' +
          '<circle cx="110" cy="118" r="4" fill="#43cf6a"/><circle cx="116" cy="118" r="4" fill="#43cf6a"/>' +
          '<circle cx="110" cy="124" r="4" fill="#43cf6a"/><circle cx="116" cy="124" r="4" fill="#43cf6a"/>' +
        '</g>' +
        /* 금테 마개 표시 + 반짝임 */
        '<rect x="38" y="110" width="30" height="26" rx="6" fill="none" stroke="#ffd24d" stroke-width="1.6" opacity=".9"/>' +
        '<path d="M128 44 l4 9 10 1 -7 7 2 10 -9 -5 -9 5 2 -10 -7 -7 10 -1z" fill="#ffe27a" class="a-spin"/>' +
        '<path d="M32 58 l3 7 8 1 -6 5 2 8 -7 -4 -7 4 2 -8 -6 -5 8 -1z" fill="#7df3ff" class="a-pulse"/>' +
      '</svg>',
    brick:
      '<svg viewBox="0 0 240 140" aria-hidden="true">' +
        '<g stroke="rgba(255,255,255,.6)" stroke-width="3" stroke-linecap="round">' +
          '<line x1="10" y1="22" x2="44" y2="22" class="a-dash"/>' +
          '<line x1="198" y1="18" x2="230" y2="18" class="a-dash d2"/>' +
        '</g>' +
        '<g class="a-bob">' +
          '<rect x="26" y="26" width="44" height="18" rx="5" fill="#ff5fa2" stroke="#fff" stroke-width="2.5"/>' +
          '<rect x="76" y="26" width="44" height="18" rx="5" fill="#ffc83d" stroke="#fff" stroke-width="2.5"/>' +
          '<rect x="126" y="26" width="44" height="18" rx="5" fill="#49d7ff" stroke="#fff" stroke-width="2.5"/>' +
          '<rect x="176" y="26" width="38" height="18" rx="5" fill="#5fe08f" stroke="#fff" stroke-width="2.5"/>' +
        '</g>' +
        '<g class="a-bob d2">' +
          '<rect x="18" y="50" width="38" height="18" rx="5" fill="#a98bff" stroke="#fff" stroke-width="2.5"/>' +
          '<rect x="62" y="50" width="44" height="18" rx="5" fill="#ff8a4c" stroke="#fff" stroke-width="2.5"/>' +
          '<rect x="112" y="50" width="44" height="18" rx="5" fill="#ff5fa2" stroke="#fff" stroke-width="2.5"/>' +
          '<rect x="162" y="50" width="44" height="18" rx="5" fill="#ffc83d" stroke="#fff" stroke-width="2.5"/>' +
        '</g>' +
        '<g class="a-bob d3">' +
          '<rect x="40" y="74" width="44" height="18" rx="5" fill="#49d7ff" stroke="#fff" stroke-width="2.5"/>' +
          '<rect x="90" y="74" width="44" height="18" rx="5" fill="#5fe08f" stroke="#fff" stroke-width="2.5"/>' +
          '<rect x="140" y="74" width="44" height="18" rx="5" fill="#a98bff" stroke="#fff" stroke-width="2.5"/>' +
        '</g>' +
        '<path d="M116 122 L108 102 L128 92" fill="none" stroke="#7df3ff" stroke-width="3" stroke-linecap="round" stroke-dasharray="5 6" class="a-dash"/>' +
        '<circle cx="132" cy="88" r="8" fill="#fff" stroke="#35c8ff" stroke-width="3" class="a-pulse"/>' +
        '<g class="a-drift">' +
          '<rect x="78" y="120" width="84" height="12" rx="6" fill="#22c4e8" stroke="#fff" stroke-width="3"/>' +
          '<rect x="86" y="123" width="40" height="3.5" rx="1.8" fill="rgba(255,255,255,.75)"/>' +
        '</g>' +
        '<path d="M206 102 l4 9 10 1 -7 7 2 10 -9 -5 -9 5 2 -10 -7 -7 10 -1z" fill="#ffe27a" class="a-spin"/>' +
      '</svg>',
    puzzlebubble:
      '<svg viewBox="0 0 240 140" aria-hidden="true">' +
        '<defs>' +
          '<linearGradient id="pbSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9fbff"/><stop offset="1" stop-color="#a5dcff"/></linearGradient>' +
          '<linearGradient id="pbRoof" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd36b"/><stop offset="1" stop-color="#e2701a"/></linearGradient>' +
          '<linearGradient id="pbGun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe08a"/><stop offset="1" stop-color="#e2701a"/></linearGradient>' +
        '</defs>' +
        '<rect x="6" y="6" width="228" height="128" rx="14" fill="url(#pbSky)"/>' +
        '<path d="M6 20 Q6 8 18 8 H222 Q234 8 234 20 V26 H6 Z" fill="url(#pbRoof)" stroke="#7a3a00" stroke-width="2.4"/>' +
        '<g stroke="rgba(255,255,255,.65)" stroke-width="2.2" fill="none" class="a-dash"><path d="M168 96 L222 54"/><path d="M222 54 L186 38"/></g>' +
        '<circle cx="186" cy="38" r="5.5" fill="none" stroke="#fff" stroke-width="2" class="a-pulse"/>' +
        '<g class="a-bob">' +
          '<circle cx="36" cy="42" r="13" fill="#ff4d6d" stroke="#fff" stroke-width="2.4"/>' +
          '<path d="M36 47 C30 43 30 38 33 37 C35 36.6 36 38.4 36 39.4 C36 38.4 37 36.6 39 37 C42 38 42 43 36 47 Z" fill="#fff"/>' +
        '</g>' +
        '<g class="a-bob d2">' +
          '<circle cx="62" cy="42" r="13" fill="#ffc531" stroke="#fff" stroke-width="2.4"/>' +
          '<path d="M62 34 l2.6 5.4 5.9 .7 -4.4 4 1.2 5.8 -5.3 -3 -5.3 3 1.2 -5.8 -4.4 -4 5.9 -.7 z" fill="#fff"/>' +
        '</g>' +
        '<g class="a-bob d3">' +
          '<circle cx="88" cy="42" r="13" fill="#3fd06a" stroke="#fff" stroke-width="2.4"/>' +
          '<path d="M88 34 C94 38 94 44 88 49 C82 44 82 38 88 34 Z" fill="#fff"/>' +
        '</g>' +
        '<g class="a-bob">' +
          '<circle cx="114" cy="42" r="13" fill="#2fa8ff" stroke="#fff" stroke-width="2.4"/>' +
          '<path d="M114 33 C119 39 122 42 122 45 A 8 8 0 1 1 106 45 C106 42 109 39 114 33 Z" fill="#fff"/>' +
        '</g>' +
        '<g class="a-bob d2">' +
          '<circle cx="140" cy="42" r="13" fill="#9f5bff" stroke="#fff" stroke-width="2.4"/>' +
          '<path d="M140 33 L148 40 L140 51 L132 40 Z" fill="#fff"/>' +
        '</g>' +
        '<g class="a-bob d3">' +
          '<circle cx="62" cy="68" r="13" fill="#ff8a3d" stroke="#fff" stroke-width="2.4"/>' +
          '<path d="M66 58 A 10 10 0 1 0 66 78 A 8 8 0 1 1 66 58 Z" fill="#fff"/>' +
        '</g>' +
        '<g class="a-bob">' +
          '<circle cx="88" cy="68" r="13" fill="#ff4d6d" stroke="#fff" stroke-width="2.4"/>' +
          '<path d="M88 73 C82 69 82 64 85 63 C87 62.6 88 64.4 88 65.4 C88 64.4 89 62.6 91 63 C94 64 94 69 88 73 Z" fill="#fff"/>' +
        '</g>' +
        '<g class="a-bob d2">' +
          '<circle cx="114" cy="68" r="13" fill="#2fa8ff" stroke="#fff" stroke-width="2.4"/>' +
          '<path d="M114 59 C119 65 122 68 122 71 A 8 8 0 1 1 106 71 C106 68 109 65 114 59 Z" fill="#fff"/>' +
        '</g>' +
        '<circle cx="140" cy="68" r="13" fill="#fff" stroke="#fff" stroke-width="2.4"/>' +
        '<circle cx="140" cy="68" r="11" fill="#ff7ad1" class="a-pulse"/>' +
        '<path d="M140 60 l2.4 5 5.4 .6 -4 3.7 1.1 5.4 -4.9 -2.8 -4.9 2.8 1.1 -5.4 -4 -3.7 5.4 -.6 z" fill="#fff"/>' +
        '<g class="a-bob d3">' +
          '<circle cx="186" cy="62" r="13" fill="#3fd06a" stroke="#fff" stroke-width="2.4"/>' +
          '<path d="M186 54 C192 58 192 64 186 69 C180 64 180 58 186 54 Z" fill="#fff"/>' +
        '</g>' +
        '<g class="a-bob d2">' +
          '<circle cx="210" cy="62" r="13" fill="#ffc531" stroke="#fff" stroke-width="2.4"/>' +
          '<path d="M210 54 l2.6 5.4 5.9 .7 -4.4 4 1.2 5.8 -5.3 -3 -5.3 3 1.2 -5.8 -4.4 -4 5.9 -.7 z" fill="#fff"/>' +
        '</g>' +
        '<g class="a-drift">' +
          '<rect x="84" y="104" width="72" height="20" rx="10" fill="url(#pbGun)" stroke="#7a3a00" stroke-width="2.4" transform="rotate(-16 120 114)"/>' +
          '<circle cx="120" cy="112" r="17" fill="#5ad6bd" stroke="#14535e" stroke-width="2.6"/>' +
          '<circle cx="114" cy="108" r="3.4" fill="#fff"/><circle cx="126" cy="108" r="3.4" fill="#fff"/>' +
          '<circle cx="114.6" cy="107" r="1.7" fill="#12303a"/><circle cx="126.6" cy="107" r="1.7" fill="#12303a"/>' +
          '<path d="M116 117 q4 3.6 8 0" fill="none" stroke="#14535e" stroke-width="2" stroke-linecap="round"/>' +
          '<path d="M114 95 q3 -6 7 -1 q4 -5 7 1" fill="#3fd06a" stroke="#0b5526" stroke-width="1.6"/>' +
        '</g>' +
        '<ellipse cx="120" cy="131" rx="52" ry="6" fill="rgba(255,255,255,.75)" stroke="#245a8c" stroke-width="2"/>' +
        '<path d="M196 24 l4 9 10 1 -7 7 2 10 -9 -5 -9 5 2 -10 -7 -7 10 -1z" fill="#fff7c2" class="a-spin"/>' +
      '</svg>',
    fishing:
      '<svg viewBox="0 0 240 140" aria-hidden="true">' +
        '<defs>' +
          '<linearGradient id="fhSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fd0ff"/><stop offset="1" stop-color="#e8f8ff"/></linearGradient>' +
          '<linearGradient id="fhWater" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3ba0e6"/><stop offset="1" stop-color="#124a92"/></linearGradient>' +
        '</defs>' +
        '<rect x="10" y="10" width="220" height="120" rx="12" fill="url(#fhSky)"/>' +
        '<rect x="10" y="70" width="220" height="60" rx="10" fill="url(#fhWater)"/>' +
        '<g stroke="rgba(255,255,255,.6)" stroke-width="2.5" fill="none" class="a-dash"><path d="M30 90 q18 -4 36 0"/><path d="M150 104 q18 -4 36 0"/></g>' +
        '<g class="a-bob">' +
          '<ellipse cx="128" cy="98" rx="26" ry="13" fill="#ffb02e" stroke="#fff" stroke-width="2.5"/>' +
          '<path d="M100 98 l-16 -10 v20 z" fill="#ffb02e" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/>' +
          '<circle cx="144" cy="94" r="3" fill="#12203a"/>' +
          '<path d="M126 88 q6 -8 12 0" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>' +
        '</g>' +
        '<g class="a-bob d2">' +
          '<line x1="76" y1="34" x2="76" y2="60" stroke="#fff" stroke-width="2"/>' +
          '<circle cx="76" cy="66" r="7" fill="#ff4d5d" stroke="#fff" stroke-width="2"/>' +
          '<path d="M70 66 a6 6 0 0 0 12 0z" fill="#fff"/>' +
        '</g>' +
        '<ellipse cx="76" cy="82" rx="26" ry="8" fill="none" stroke="rgba(255,255,255,.7)" stroke-width="2.5" class="a-pulse"/>' +
        '<g class="a-bob d3">' +
          '<path d="M34 86 Q56 40 76 34" fill="none" stroke="#7a4a1e" stroke-width="5" stroke-linecap="round"/>' +
          '<circle cx="30" cy="78" r="10" fill="#f7cfa6" stroke="#fff" stroke-width="2"/>' +
          '<ellipse cx="30" cy="68" rx="17" ry="5" fill="#e9b85c" stroke="#fff" stroke-width="1.6"/>' +
          '<rect x="22" y="86" width="16" height="24" rx="6" fill="#ffd43b" stroke="#fff" stroke-width="2"/>' +
        '</g>' +
        '<path d="M196 40 l4 9 10 1 -7 7 2 10 -9 -5 -9 5 2 -10 -7 -7 10 -1z" fill="#ffe27a" class="a-spin"/>' +
      '</svg>',
    defender:
      '<svg viewBox="0 0 240 140" aria-hidden="true">' +
        '<g stroke="rgba(255,255,255,.6)" stroke-width="3" stroke-linecap="round">' +
          '<line x1="12" y1="20" x2="44" y2="20" class="a-dash"/>' +
          '<line x1="196" y1="18" x2="228" y2="18" class="a-dash d2"/>' +
          '<line x1="16" y1="112" x2="46" y2="112" class="a-dash d3"/>' +
        '</g>' +
        '<g class="a-bob">' +
          '<rect x="52" y="34" width="40" height="8" rx="4" fill="#58b7ff" stroke="#fff" stroke-width="1.5"/>' +
          '<rect x="44" y="42" width="56" height="10" rx="5" fill="#ff5fa2" stroke="#fff" stroke-width="1.5"/>' +
          '<circle cx="62" cy="47" r="3" fill="#fff"/><circle cx="82" cy="47" r="3" fill="#fff"/>' +
          '<rect x="50" y="52" width="10" height="8" rx="2" fill="#58b7ff"/><rect x="84" y="52" width="10" height="8" rx="2" fill="#58b7ff"/>' +
        '</g>' +
        '<g class="a-bob d2">' +
          '<rect x="148" y="34" width="40" height="8" rx="4" fill="#7dff5a" stroke="#fff" stroke-width="1.5"/>' +
          '<rect x="140" y="42" width="56" height="10" rx="5" fill="#ffd43b" stroke="#fff" stroke-width="1.5"/>' +
          '<circle cx="158" cy="47" r="3" fill="#12203a"/><circle cx="178" cy="47" r="3" fill="#12203a"/>' +
          '<rect x="146" y="52" width="10" height="8" rx="2" fill="#7dff5a"/><rect x="180" y="52" width="10" height="8" rx="2" fill="#7dff5a"/>' +
        '</g>' +
        '<g class="a-zoom"><rect x="116" y="70" width="8" height="14" rx="4" fill="#7df3ff"/></g>' +
        '<g class="a-zoom d2"><rect x="100" y="66" width="7" height="12" rx="3.5" fill="#bff7ff"/></g>' +
        '<g class="a-zoom d3"><rect x="133" y="66" width="7" height="12" rx="3.5" fill="#bff7ff"/></g>' +
        '<g class="a-bob">' +
          '<path d="M120 92 L132 112 L148 118 L140 124 L128 120 L120 126 L112 120 L100 124 L92 118 L108 112 Z" fill="#7df3ff" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/>' +
          '<ellipse cx="120" cy="112" rx="5" ry="9" fill="#ff4d6d" stroke="#fff" stroke-width="1.5"/>' +
          '<path d="M112 124 L120 138 L128 124 Z" fill="#ffc83d" class="a-flame"/>' +
        '</g>' +
        '<path d="M212 62 l4 9 10 1 -7 7 2 10 -9 -5 -9 5 2 -10 -7 -7 10 -1z" fill="#ffe27a" class="a-spin"/>' +
        '<path d="M22 62 l3 7 8 1 -6 5 2 8 -7 -4 -7 4 2 -8 -6 -5 8 -1z" fill="#c08bff" class="a-pulse"/>' +
      '</svg>',
    janggi:
      '<svg viewBox="0 0 240 140" aria-hidden="true">' +
        '<rect x="14" y="10" width="212" height="120" rx="10" fill="#f7dda8" stroke="#a8662a" stroke-width="3"/>' +
        '<g stroke="#8a5a22" stroke-width="1.4">' +
          '<path d="M30 30h180M30 58h180M30 86h180M30 114h180M30 30v84M60 30v84M90 30v84M120 30v84M150 30v84M180 30v84M210 30v84"/>' +
          '<path d="M90 30 L120 58 M120 30 L90 58 M90 86 L120 114 M120 86 L90 114" opacity=".6"/>' +
        '</g>' +
        '<g class="a-bob">' +
          '<circle cx="75" cy="58" r="16" fill="#effbf3" stroke="#169155" stroke-width="3"/>' +
          '<text x="75" y="64" text-anchor="middle" font-size="16" font-weight="900" fill="#0b6a38" font-family="sans-serif">馬</text>' +
        '</g>' +
        '<g class="a-bob d2">' +
          '<circle cx="150" cy="58" r="16" fill="#fff1f2" stroke="#cf2f4a" stroke-width="3"/>' +
          '<text x="150" y="64" text-anchor="middle" font-size="16" font-weight="900" fill="#b11f3a" font-family="sans-serif">包</text>' +
        '</g>' +
        '<g class="a-bob d3">' +
          '<circle cx="120" cy="30" r="15" fill="#fff1f2" stroke="#cf2f4a" stroke-width="3"/>' +
          '<text x="120" y="36" text-anchor="middle" font-size="15" font-weight="900" fill="#b11f3a" font-family="sans-serif">漢</text>' +
        '</g>' +
        '<g class="a-pulse">' +
          '<circle cx="180" cy="86" r="15" fill="#effbf3" stroke="#169155" stroke-width="3"/>' +
          '<text x="180" y="91" text-anchor="middle" font-size="14" font-weight="900" fill="#0b6a38" font-family="sans-serif">楚</text>' +
        '</g>' +
        '<circle cx="75" cy="58" r="20" fill="none" stroke="#ff9f1c" stroke-width="3" class="a-pulse"/>' +
        '<circle cx="180" cy="114" r="6" fill="rgba(22,145,85,.6)"/>' +
        '<path d="M212 96 l4 9 10 1 -7 7 2 10 -9 -5 -9 5 2 -10 -7 -7 10 -1z" fill="#ffe27a" class="a-spin"/>' +
      '</svg>',
    omok:
      '<svg viewBox="0 0 240 140" aria-hidden="true">' +
        '<rect x="14" y="10" width="212" height="120" rx="10" fill="#f7dda8" stroke="#a8662a" stroke-width="3"/>' +
        '<g stroke="#8a5a22" stroke-width="1.4">' +
          '<path d="M40 28h160M40 56h160M40 84h160M40 112h160M40 28v84M80 28v84M120 28v84M160 28v84M200 28v84"/>' +
        '</g>' +
        '<line x1="36" y1="84" x2="204" y2="84" stroke="#ffc83d" stroke-width="7" stroke-linecap="round" opacity=".55" class="a-pulse"/>' +
        '<g class="a-bob">' +
          '<circle cx="40" cy="84" r="11" fill="#262b3a" stroke="#0b0e18" stroke-width="1.5"/>' +
          '<circle cx="80" cy="84" r="11" fill="#262b3a" stroke="#0b0e18" stroke-width="1.5"/>' +
          '<circle cx="120" cy="84" r="11" fill="#262b3a" stroke="#0b0e18" stroke-width="1.5"/>' +
          '<circle cx="160" cy="84" r="11" fill="#262b3a" stroke="#0b0e18" stroke-width="1.5"/>' +
        '</g>' +
        '<g class="a-bob d2">' +
          '<circle cx="200" cy="84" r="11" fill="#262b3a" stroke="#0b0e18" stroke-width="1.5"/>' +
          '<circle cx="200" cy="84" r="3.4" fill="#ff3d63" stroke="#fff" stroke-width="1.2"/>' +
          '<circle cx="80" cy="56" r="11" fill="#fff" stroke="#8b93a8" stroke-width="1.5"/>' +
          '<circle cx="160" cy="56" r="11" fill="#fff" stroke="#8b93a8" stroke-width="1.5"/>' +
          '<circle cx="120" cy="28" r="11" fill="#fff" stroke="#8b93a8" stroke-width="1.5"/>' +
          '<circle cx="40" cy="112" r="11" fill="#fff" stroke="#8b93a8" stroke-width="1.5"/>' +
        '</g>' +
        '<path d="M210 22 l4 9 10 1 -7 7 2 10 -9 -5 -9 5 2 -10 -7 -7 10 -1z" fill="#ffe27a" class="a-spin"/>' +
      '</svg>',
    billiards3:
      '<svg viewBox="0 0 240 140" aria-hidden="true">' +
        '<rect x="10" y="22" width="220" height="100" rx="14" fill="#b9772f" stroke="#6b3d12" stroke-width="3"/>' +
        '<rect x="22" y="34" width="196" height="76" rx="6" fill="#0f5a37"/>' +
        '<rect x="28" y="40" width="184" height="64" rx="4" fill="#2ea66a"/>' +
        '<path d="M74 78 L46 58 L100 48 L196 54 L166 64" fill="none" stroke="#fff5b8" stroke-width="2.5" stroke-dasharray="6 5" class="a-dash"/>' +
        '<line x1="24" y1="104" x2="58" y2="86" stroke="#e7c183" stroke-width="5" stroke-linecap="round"/>' +
        '<line x1="30" y1="101" x2="40" y2="95" stroke="#fff" stroke-width="5" stroke-linecap="round"/>' +
        '<g class="a-bob">' +
          '<circle cx="74" cy="78" r="10" fill="#fff" stroke="#8994ab" stroke-width="2"/>' +
          '<circle cx="78" cy="81" r="2" fill="#e8365d"/>' +
        '</g>' +
        '<g class="a-bob d2"><circle cx="166" cy="60" r="10" fill="#ffd23d" stroke="#b47a00" stroke-width="2"/></g>' +
        '<g class="a-bob d3"><circle cx="186" cy="86" r="10" fill="#e8365d" stroke="#7d0b20" stroke-width="2"/></g>' +
        '<text x="120" y="24" text-anchor="middle" font-size="12" font-weight="900" fill="#fff" font-family="sans-serif">3 CUSHION</text>' +
        '<path d="M214 96 l4 9 10 1 -7 7 2 10 -9 -5 -9 5 2 -10 -7 -7 10 -1z" fill="#ffe27a" class="a-spin"/>' +
      '</svg>',
    billiards4:
      '<svg viewBox="0 0 240 140" aria-hidden="true">' +
        '<rect x="10" y="22" width="220" height="100" rx="14" fill="#b9772f" stroke="#6b3d12" stroke-width="3"/>' +
        '<rect x="22" y="34" width="196" height="76" rx="6" fill="#0f5a37"/>' +
        '<rect x="28" y="40" width="184" height="64" rx="4" fill="#2ea66a"/>' +
        '<path d="M66 80 L110 60" fill="none" stroke="#fff5b8" stroke-width="2.5" stroke-dasharray="6 5" class="a-dash"/>' +
        '<line x1="20" y1="110" x2="50" y2="88" stroke="#e7c183" stroke-width="5" stroke-linecap="round"/>' +
        '<line x1="25" y1="107" x2="34" y2="100" stroke="#fff" stroke-width="5" stroke-linecap="round"/>' +
        '<g class="a-bob"><circle cx="66" cy="80" r="10" fill="#fff" stroke="#8994ab" stroke-width="2"/><circle cx="70" cy="83" r="2" fill="#e8365d"/></g>' +
        '<g class="a-bob d2"><circle cx="118" cy="62" r="10" fill="#e8365d" stroke="#7d0b20" stroke-width="2"/></g>' +
        '<g class="a-bob d3"><circle cx="138" cy="88" r="10" fill="#e8365d" stroke="#7d0b20" stroke-width="2"/></g>' +
        '<g class="a-bob d2"><circle cx="190" cy="84" r="10" fill="#ffd23d" stroke="#b47a00" stroke-width="2"/></g>' +
        '<g class="a-pulse">' +
          '<rect x="158" y="12" width="66" height="22" rx="9" fill="#22c55e" stroke="#fff" stroke-width="2"/>' +
          '<text x="191" y="28" text-anchor="middle" font-size="14" font-weight="900" fill="#fff" font-family="sans-serif">+10</text>' +
        '</g>' +
      '</svg>',
    ageofwar:
      '<svg viewBox="0 0 240 140" aria-hidden="true">' +
        '<defs>' +
          '<linearGradient id="aow-sky" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0" stop-color="#9fd8ff"/><stop offset=".6" stop-color="#ffe4b8"/><stop offset="1" stop-color="#ffcf9a"/>' +
          '</linearGradient>' +
        '</defs>' +
        '<rect x="0" y="0" width="240" height="140" rx="10" fill="url(#aow-sky)"/>' +
        '<circle cx="120" cy="44" r="18" fill="#fff3c4" class="a-pulse"/>' +
        '<path d="M0 92 q30 -14 56 -4 q28 10 60 2 q30 -8 62 2 q28 8 62 0 v48 h-240z" fill="#9c7a4d"/>' +
        '<path d="M0 104 q40 -10 80 -2 q40 8 80 0 q40 -8 80 2 v36 h-240z" fill="#6b512f"/>' +
        '<!-- 내 기지: 원시 천막 -->' +
        '<g class="a-bob">' +
          '<path d="M12 100 L30 62 L48 100 Z" fill="#b98544" stroke="#fff" stroke-width="2"/>' +
          '<path d="M22 100 L30 74 L38 100 Z" fill="#8a5a2b"/>' +
          '<rect x="6" y="100" width="50" height="6" rx="3" fill="#4a3320" opacity=".5"/>' +
          '<circle cx="30" cy="56" r="4" fill="#efe7d2"/>' +
        '</g>' +
        '<!-- 적 기지: 사이버 타워 -->' +
        '<g class="a-bob d2">' +
          '<rect x="184" y="58" width="36" height="46" rx="5" fill="#5b6194" stroke="#fff" stroke-width="2"/>' +
          '<path d="M194 58 L202 38 L210 58 Z" fill="#6f76b4" stroke="#fff" stroke-width="1.6"/>' +
          '<rect x="190" y="66" width="24" height="6" rx="3" fill="#22e3ff"/>' +
          '<rect x="190" y="80" width="24" height="6" rx="3" fill="#ff4fd8"/>' +
          '<circle cx="202" cy="34" r="4" fill="#d8fbff" stroke="#22e3ff" stroke-width="1.6"/>' +
        '</g>' +
        '<!-- 유닛: 원시 전사 vs 레이저 병사 -->' +
        '<g class="a-bob">' +
          '<rect x="60" y="84" width="14" height="18" rx="5" fill="#9a6a33" stroke="#fff" stroke-width="1.6"/>' +
          '<circle cx="67" cy="79" r="6" fill="#f0c8a0" stroke="#fff" stroke-width="1.4"/>' +
          '<path d="M74 84 l16 -10" stroke="#8a5a2b" stroke-width="4" stroke-linecap="round"/>' +
          '<circle cx="91" cy="73" r="4.5" fill="#a97642" stroke="#fff" stroke-width="1.2"/>' +
          '<path d="M60 100 l-3 6 M74 100 l3 6" stroke="#6b4a24" stroke-width="3" stroke-linecap="round"/>' +
        '</g>' +
        '<g class="a-bob d3">' +
          '<rect x="164" y="84" width="14" height="18" rx="4" fill="#5a5fa8" stroke="#fff" stroke-width="1.6"/>' +
          '<circle cx="171" cy="79" r="6" fill="#e8ccb0" stroke="#fff" stroke-width="1.4"/>' +
          '<rect x="164" y="73" width="14" height="6" rx="3" fill="#4a5088"/>' +
          '<path d="M160 92 l-14 -4" stroke="#22e3ff" stroke-width="3.5" stroke-linecap="round" class="a-pulse"/>' +
          '<path d="M164 100 l-3 6 M178 100 l3 6" stroke="#3a3f6a" stroke-width="3" stroke-linecap="round"/>' +
        '</g>' +
        '<!-- 필살기: 운석 -->' +
        '<g class="a-zoom">' +
          '<path d="M126 16 l14 26" stroke="#ffb15a" stroke-width="6" stroke-linecap="round" opacity=".85"/>' +
          '<circle cx="142" cy="48" r="8" fill="#8a5a3b" stroke="#fff" stroke-width="1.8"/>' +
          '<circle cx="140" cy="45" r="3" fill="#c98a3a"/>' +
        '</g>' +
        '<!-- 골드 코인 -->' +
        '<g class="a-pulse">' +
          '<circle cx="120" cy="104" r="11" fill="#ffd23d" stroke="#b47a00" stroke-width="2"/>' +
          '<text x="120" y="108" text-anchor="middle" font-size="12" font-weight="900" fill="#7a4a00" font-family="sans-serif">G</text>' +
        '</g>' +
        '<path d="M214 22 l3 7 8 1 -6 5 2 8 -7 -4 -7 4 2 -8 -6 -5 8 -1z" fill="#ffe27a" class="a-spin"/>' +
      '</svg>',
    freekick:
      '<svg viewBox="0 0 240 140" aria-hidden="true">' +
        '<defs>' +
          '<linearGradient id="fkSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a1240"/><stop offset="1" stop-color="#2a49b0"/></linearGradient>' +
          '<linearGradient id="fkGrass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3cb878"/><stop offset="1" stop-color="#1f8550"/></linearGradient>' +
        '</defs>' +
        '<rect width="240" height="140" rx="10" fill="url(#fkSky)"/>' +
        '<g fill="#fff" opacity=".8"><circle cx="24" cy="16" r="2.4" class="a-bob"/><circle cx="52" cy="10" r="1.8" class="a-bob d2"/><circle cx="86" cy="14" r="2" class="a-bob d3"/><circle cx="206" cy="54" r="1.8" class="a-bob d2"/></g>' +
        '<rect x="0" y="62" width="240" height="78" fill="url(#fkGrass)"/>' +
        '<g fill="#fff" opacity=".07"><rect x="0" y="80" width="240" height="14"/><rect x="0" y="108" width="240" height="18"/></g>' +
        '<rect x="114" y="28" width="122" height="40" fill="rgba(8,14,46,.28)"/>' +
        '<g stroke="rgba(255,255,255,.5)" stroke-width="1">' +
          '<path d="M126 28v40M138 28v40M150 28v40M162 28v40M174 28v40M186 28v40M198 28v40M210 28v40M222 28v40"/>' +
          '<path d="M114 38h122M114 48h122M114 58h122"/>' +
        '</g>' +
        '<rect x="111" y="26" width="7" height="46" rx="2" fill="#fff" stroke="#1c2258" stroke-width="1.2"/>' +
        '<rect x="232" y="26" width="7" height="46" rx="2" fill="#fff" stroke="#1c2258" stroke-width="1.2"/>' +
        '<rect x="110" y="21" width="130" height="8" rx="3" fill="#fff" stroke="#1c2258" stroke-width="1.2"/>' +
        '<g class="a-bob d2">' +
          '<circle cx="176" cy="52" r="7" fill="#f4c9a0" stroke="#1c2258" stroke-width="1.2"/>' +
          '<rect x="167" y="58" width="18" height="15" rx="5" fill="#ffb02e" stroke="#1c2258" stroke-width="1.2"/>' +
          '<path d="M169 60 L160 49 M183 60 L192 49" stroke="#ffb02e" stroke-width="4.5" stroke-linecap="round"/>' +
          '<circle cx="158" cy="47" r="4.4" fill="#7df3ff" stroke="#1c2258" stroke-width="1"/>' +
          '<circle cx="194" cy="47" r="4.4" fill="#7df3ff" stroke="#1c2258" stroke-width="1"/>' +
        '</g>' +
        '<g class="a-bob d3">' +
          '<rect x="88" y="84" width="12" height="20" rx="4" fill="#e8455f" stroke="#fff" stroke-width="1.4"/>' +
          '<circle cx="94" cy="79" r="5.4" fill="#f4c9a0" stroke="#fff" stroke-width="1.2"/>' +
          '<rect x="103" y="87" width="12" height="20" rx="4" fill="#d7263d" stroke="#fff" stroke-width="1.4"/>' +
          '<circle cx="109" cy="82" r="5.4" fill="#f4c9a0" stroke="#fff" stroke-width="1.2"/>' +
        '</g>' +
        '<path d="M52 104 C120 96 196 84 228 34" fill="none" stroke="#fff5b8" stroke-width="2.6" stroke-dasharray="6 5" stroke-linecap="round" class="a-dash"/>' +
        '<path d="M228 34 l-9 9 M228 34 l-12 -1" stroke="#fff5b8" stroke-width="2.6" stroke-linecap="round" fill="none"/>' +
        '<g transform="translate(52 104)">' +
          '<g class="a-spin">' +
            '<circle cx="0" cy="0" r="15" fill="#fff" stroke="#1c2258" stroke-width="2"/>' +
            '<path d="M0 -9 l6 4 -2 7 -8 0 -2 -7z" fill="#1c2258"/>' +
            '<path d="M-13 -6 l6 2 -1 5 -6 -2z M10 -8 l6 4 -3 5 -5 -4z M-10 8 l6 -2 2 5 -6 2z M9 9 l5 -4 3 6 -6 2z" fill="#1c2258"/>' +
          '</g>' +
        '</g>' +
        '<circle cx="118" cy="86" r="12" fill="none" stroke="#ffe27a" stroke-width="2.2" stroke-dasharray="4 4" class="a-pulse"/>' +
        '<path d="M206 98 l4 9 10 1 -7 7 2 10 -9 -5 -9 5 2 -10 -7 -7 10 -1z" fill="#ffe27a" class="a-spin"/>' +
      '</svg>',
    homerun:
      '<svg viewBox="0 0 240 140" aria-hidden="true">' +
        '<defs>' +
          '<linearGradient id="hrSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1238"/><stop offset=".65" stop-color="#2a3f96"/><stop offset="1" stop-color="#6b5bd6"/></linearGradient>' +
          '<linearGradient id="hrGrass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c7a43"/><stop offset="1" stop-color="#3cbf6c"/></linearGradient>' +
        '</defs>' +
        '<rect x="6" y="6" width="228" height="128" rx="12" fill="url(#hrSky)"/>' +
        '<rect x="6" y="42" width="228" height="26" fill="#101a52"/>' +
        '<g>' +
          '<circle cx="18" cy="50" r="2.4" fill="#fff"/><circle cx="32" cy="56" r="2.4" fill="#ffe27a"/><circle cx="46" cy="49" r="2.4" fill="#ff7a8a"/><circle cx="60" cy="56" r="2.4" fill="#7cc4ea"/><circle cx="74" cy="50" r="2.4" fill="#fff"/><circle cx="88" cy="57" r="2.4" fill="#ffb46b"/><circle cx="102" cy="50" r="2.4" fill="#c9a6ff"/><circle cx="116" cy="56" r="2.4" fill="#fff"/>' +
          '<circle cx="130" cy="50" r="2.4" fill="#ffe27a"/><circle cx="144" cy="56" r="2.4" fill="#7cc4ea"/><circle cx="158" cy="50" r="2.4" fill="#ff7a8a"/><circle cx="172" cy="57" r="2.4" fill="#fff"/><circle cx="186" cy="50" r="2.4" fill="#8fe5c0"/><circle cx="200" cy="56" r="2.4" fill="#ffe27a"/><circle cx="214" cy="50" r="2.4" fill="#fff"/><circle cx="226" cy="56" r="2.4" fill="#ffb46b"/>' +
        '</g>' +
        '<rect x="6" y="66" width="228" height="10" fill="#0f5238"/>' +
        '<rect x="6" y="66" width="228" height="2.5" fill="#ffe27a"/>' +
        '<path d="M6 76 H234 V134 H6 Z" fill="url(#hrGrass)"/>' +
        '<path d="M6 92 H234 V102 H6 Z" fill="rgba(255,255,255,.07)"/>' +
        '<path d="M6 114 H234 V124 H6 Z" fill="rgba(255,255,255,.07)"/>' +
        '<rect x="98" y="72" width="44" height="44" rx="3" fill="rgba(10,20,60,.28)" stroke="#c4e9ff" stroke-width="2" class="a-pulse"/>' +
        '<path d="M98 84 h44 M98 98 h44 M113 72 v44 M128 72 v44" stroke="rgba(160,200,255,.3)" stroke-width="1"/>' +
        '<g class="a-bob">' +
          '<circle cx="66" cy="96" r="8" fill="#f1c59b"/><path d="M58 94 a8 8 0 0 1 16 0z" fill="#1d3a9e"/>' +
          '<rect x="57" y="102" width="18" height="22" rx="6" fill="#fbfaf4" stroke="#1c2258" stroke-width="1.4"/>' +
          '<path d="M60 124 l-2 8 M72 124 l2 8" stroke="#f1eee6" stroke-width="5" stroke-linecap="round"/>' +
          '<line x1="76" y1="104" x2="96" y2="86" stroke="#e2b166" stroke-width="5" stroke-linecap="round"/>' +
        '</g>' +
        '<path d="M104 92 Q140 36 204 28" fill="none" stroke="#ffe27a" stroke-width="2.5" stroke-dasharray="5 5" class="a-dash"/>' +
        '<g class="a-pulse">' +
          '<circle cx="204" cy="26" r="9" fill="#fff" stroke="#d62d40" stroke-width="1.6"/>' +
          '<path d="M198 22 q6 6 12 0 M198 30 q6 -6 12 0" fill="none" stroke="#d62d40" stroke-width="1.4"/>' +
        '</g>' +
        '<path d="M176 16 l3 7 8 1 -6 5 2 8 -7 -4 -7 4 2 -8 -6 -5 8 -1z" fill="#ffd23d" class="a-spin"/>' +
        '<path d="M30 24 l3 7 8 1 -6 5 2 8 -7 -4 -7 4 2 -8 -6 -5 8 -1z" fill="#ff5c6d" class="a-pulse"/>' +
        '<text x="120" y="20" text-anchor="middle" font-size="11" font-weight="900" fill="#ffe27a" font-family="sans-serif">HOME RUN!</text>' +
      '</svg>',
    pingpong:
      '<svg viewBox="0 0 240 140" aria-hidden="true">' +
        '<defs>' +
          '<linearGradient id="ppBg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22a76a"/><stop offset="1" stop-color="#0d6b42"/></linearGradient>' +
          '<linearGradient id="ppTb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3480ee"/><stop offset="1" stop-color="#1747a8"/></linearGradient>' +
        '</defs>' +
        '<rect width="240" height="140" rx="10" fill="url(#ppBg)"/>' +
        '<rect x="30" y="16" width="180" height="108" rx="10" fill="rgba(0,0,0,.25)"/>' +
        '<rect x="30" y="13" width="180" height="108" rx="10" fill="#0a2456"/>' +
        '<rect x="35" y="18" width="170" height="98" rx="6" fill="url(#ppTb)"/>' +
        '<g stroke="rgba(255,255,255,.92)" stroke-width="2" fill="none"><rect x="38" y="21" width="164" height="92" rx="3"/><line x1="120" y1="23" x2="120" y2="111"/></g>' +
        '<rect x="32" y="63" width="176" height="9" fill="rgba(255,255,255,.30)"/>' +
        '<g stroke="rgba(255,255,255,.85)" stroke-width="1"><path d="M34 63v9M50 63v9M66 63v9M82 63v9M98 63v9M114 63v9M130 63v9M146 63v9M162 63v9M178 63v9M194 63v9M206 63v9"/></g>' +
        '<rect x="30" y="61.5" width="180" height="3" fill="#fff"/>' +
        '<rect x="26" y="57" width="7" height="16" rx="2.5" fill="#e8eefc" stroke="#0a2456" stroke-width="1.2"/>' +
        '<rect x="207" y="57" width="7" height="16" rx="2.5" fill="#e8eefc" stroke="#0a2456" stroke-width="1.2"/>' +
        '<g class="a-bob"><ellipse cx="120" cy="107" rx="30" ry="8.5" fill="#e63946" stroke="#fff" stroke-width="2"/><rect x="114" y="112" width="12" height="15" rx="4" fill="#d9a55b" stroke="#6b3d12" stroke-width="1.5"/></g>' +
        '<g class="a-bob d2"><ellipse cx="120" cy="26" rx="30" ry="8.5" fill="#2b3350" stroke="#fff" stroke-width="2"/><rect x="114" y="8" width="12" height="15" rx="4" fill="#d9a55b" stroke="#6b3d12" stroke-width="1.5"/></g>' +
        '<path d="M78 112 Q96 48 196 32" fill="none" stroke="#fff5b8" stroke-width="2.4" stroke-dasharray="5 5" class="a-dash"/>' +
        '<path d="M196 32 l-9 7 M196 32 l-11 -2" fill="none" stroke="#fff5b8" stroke-width="2.4" stroke-linecap="round"/>' +
        '<g class="a-bob d3"><circle cx="152" cy="59" r="8.5" fill="#fff" stroke="#ffb84d" stroke-width="2"/><path d="M145 57 q7 6 14 -3" fill="none" stroke="#ffb84d" stroke-width="1.8" stroke-linecap="round"/></g>' +
        '<path d="M214 100 l4 9 10 1 -7 7 2 10 -9 -5 -9 5 2 -10 -7 -7 10 -1z" fill="#ffe27a" class="a-spin"/>' +
      '</svg>',
    slamdunk:
      '<svg viewBox="0 0 240 140" aria-hidden="true">' +
        '<defs>' +
          '<linearGradient id="sdFloor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f8dca6"/><stop offset="1" stop-color="#cf8f48"/></linearGradient>' +
        '</defs>' +
        '<rect x="0" y="100" width="240" height="40" fill="url(#sdFloor)"/>' +
        '<path d="M0 100 H240" stroke="#fff" stroke-width="2" opacity=".55"/>' +
        '<g stroke="rgba(255,255,255,.6)" stroke-width="3" stroke-linecap="round">' +
          '<line x1="12" y1="22" x2="42" y2="22" class="a-dash"/>' +
          '<line x1="200" y1="16" x2="230" y2="16" class="a-dash d2"/>' +
        '</g>' +
        /* 골대 기둥 + 백보드 + 림 + 네트 */
        '<rect x="218" y="28" width="7" height="78" rx="3" fill="#3c486c" stroke="#fff" stroke-width="1.6"/>' +
        '<rect x="196" y="24" width="12" height="48" rx="3" fill="#f4f8ff" stroke="#ff4d5e" stroke-width="3"/>' +
        '<path d="M168 52 H200" stroke="#ff7b1c" stroke-width="6" stroke-linecap="round"/>' +
        '<g stroke="rgba(255,255,255,.92)" stroke-width="1.6" fill="none" class="a-bob">' +
          '<path d="M170 55 L174 84 M180 55 L180 86 M190 55 L186 84 M198 55 L194 84 M172 67 H196 M175 77 H192"/>' +
        '</g>' +
        /* 수비수(빨강) 블록 점프 */
        '<g class="a-bob d2">' +
          '<rect x="60" y="64" width="24" height="27" rx="8" fill="#ff4a5c" stroke="#fff" stroke-width="2"/>' +
          '<circle cx="72" cy="53" r="10" fill="#eec196" stroke="#fff" stroke-width="2"/>' +
          '<path d="M63 50 a10 10 0 0 1 19 0 z" fill="#3b1f14"/>' +
          '<rect x="62" y="86" width="9" height="20" rx="4" fill="#bf2a3c"/>' +
          '<rect x="77" y="86" width="9" height="20" rx="4" fill="#bf2a3c"/>' +
          '<path d="M82 68 L93 40" stroke="#eec196" stroke-width="7" stroke-linecap="round"/>' +
          '<circle cx="94" cy="38" r="5" fill="#eec196" stroke="#fff" stroke-width="1.2"/>' +
        '</g>' +
        /* 덩커(파랑) 슬램 덩크 */
        '<g class="a-bob">' +
          '<rect x="120" y="50" width="27" height="31" rx="9" fill="#2f6bff" stroke="#fff" stroke-width="2" transform="rotate(16 133 65)"/>' +
          '<circle cx="143" cy="43" r="11" fill="#f6cfa4" stroke="#fff" stroke-width="2"/>' +
          '<path d="M134 39 a11 11 0 0 1 20 0 z" fill="#241a12"/>' +
          '<rect x="135" y="34" width="17" height="4.5" rx="2.2" fill="#ffe27a"/>' +
          '<path d="M124 82 L112 108 M141 82 L153 104" stroke="#1b3fb4" stroke-width="10" stroke-linecap="round"/>' +
          '<path d="M152 50 L174 31" stroke="#f6cfa4" stroke-width="8" stroke-linecap="round"/>' +
          '<g class="a-pulse">' +
            '<circle cx="179" cy="27" r="12" fill="#ff9436" stroke="#3a1a04" stroke-width="2"/>' +
            '<path d="M168 27 H190 M179 16 V38 M172 20 Q179 27 172 34 M186 20 Q179 27 186 34" stroke="#3a1a04" stroke-width="1.4" fill="none"/>' +
          '</g>' +
        '</g>' +
        '<g stroke="#ffe27a" stroke-width="3" stroke-linecap="round" class="a-dash">' +
          '<path d="M84 104 H116"/><path d="M70 112 H104"/>' +
        '</g>' +
        '<g class="a-pulse">' +
          '<rect x="18" y="10" width="88" height="24" rx="10" fill="#ffc83d" stroke="#fff" stroke-width="2.2"/>' +
          '<text x="62" y="27" text-anchor="middle" font-size="13.5" font-weight="900" fill="#3a1a04" font-family="sans-serif">SLAM DUNK!</text>' +
        '</g>' +
        '<path d="M208 108 l4 9 10 1 -7 7 2 10 -9 -5 -9 5 2 -10 -7 -7 10 -1z" fill="#ffe27a" class="a-spin"/>' +
      '</svg>',
    pitching:
      '<svg viewBox="0 0 240 140" aria-hidden="true">' +
        '<defs>' +
          '<linearGradient id="ptSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#081030"/><stop offset="1" stop-color="#1c3a9c"/></linearGradient>' +
        '</defs>' +
        '<rect width="240" height="140" rx="10" fill="url(#ptSky)"/>' +
        '<g fill="#fff" opacity=".78"><circle cx="26" cy="16" r="2.2" class="a-bob"/><circle cx="58" cy="10" r="1.8" class="a-bob d2"/><circle cx="198" cy="14" r="2" class="a-bob d3"/><circle cx="220" cy="30" r="1.6" class="a-bob d2"/></g>' +
        '<rect x="0" y="70" width="240" height="70" fill="#2f9b61"/>' +
        '<ellipse cx="120" cy="124" rx="100" ry="34" fill="#b9773f"/>' +
        '<rect x="84" y="34" width="72" height="62" rx="3" fill="rgba(255,255,255,.10)" stroke="#fff" stroke-width="2.4"/>' +
        '<path d="M108 34v62M132 34v62M84 55h72M84 75h72" stroke="rgba(255,255,255,.35)" stroke-width="1.2"/>' +
        '<path d="M84 34h14M84 34v14M156 34h-14M156 34v14M84 96h14M84 96v-14M156 96h-14M156 96v-14" stroke="#ffd65a" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
        '<path d="M120 128 C118 96 132 62 152 40" fill="none" stroke="#fff5b8" stroke-width="2.6" stroke-dasharray="6 5" stroke-linecap="round" class="a-dash"/>' +
        '<g class="a-bob">' +
          '<circle cx="120" cy="108" r="15" fill="#fff" stroke="#1c2258" stroke-width="2"/>' +
          '<path d="M110 100 q9 8 0 16 M130 100 q-9 8 0 16" fill="none" stroke="#e2233a" stroke-width="2" stroke-linecap="round"/>' +
          '<path d="M107 103 l-4 2 M107 108 l-4 0 M108 113 l-4 -2 M133 103 l4 2 M133 108 l4 0 M132 113 l4 -2" stroke="#e2233a" stroke-width="1.4" stroke-linecap="round"/>' +
        '</g>' +
        '<g transform="translate(206 100)">' +
          '<circle r="17" fill="#f7f9ff" stroke="#1c2258" stroke-width="2"/>' +
          '<path d="M-12 -9 q10 9 0 18 M12 -9 q-10 9 0 18" fill="none" stroke="#e2233a" stroke-width="2"/>' +
          '<circle cx="0" cy="0" r="3.2" fill="#ff3d63" stroke="#fff" stroke-width="1.2"/>' +
          '<path d="M-21 -4 A22 22 0 0 1 -10 -17" fill="none" stroke="#7df3ff" stroke-width="2" stroke-linecap="round" class="a-spin"/>' +
        '</g>' +
        '<g class="a-bob d2">' +
          '<circle cx="52" cy="60" r="7.5" fill="#f4c9a0" stroke="#1c2258" stroke-width="1.2"/>' +
          '<path d="M44.5 57 a7.5 7.5 0 0 1 15 0 z" fill="#1f3fa8" stroke="#1c2258" stroke-width="1"/>' +
          '<rect x="43" y="67" width="18" height="21" rx="5" fill="#e8ecf9" stroke="#1c2258" stroke-width="1.2"/>' +
          '<rect x="43" y="88" width="7" height="16" rx="3" fill="#1f3fa8"/><rect x="54" y="88" width="7" height="16" rx="3" fill="#1f3fa8"/>' +
          '<path d="M60 70 L74 52" stroke="#e7c183" stroke-width="5" stroke-linecap="round"/>' +
          '<path d="M72 54 l6 -8" stroke="#c98a3a" stroke-width="7" stroke-linecap="round"/>' +
        '</g>' +
        '<g class="a-pulse"><rect x="162" y="10" width="70" height="22" rx="9" fill="#ffc83d" stroke="#fff" stroke-width="2"/>' +
        '<text x="197" y="26" text-anchor="middle" font-size="13" font-weight="900" fill="#1c1226" font-family="sans-serif">STRIKE!</text></g>' +
        '<path d="M30 104 l4 9 10 1 -7 7 2 10 -9 -5 -9 5 2 -10 -7 -7 10 -1z" fill="#ffe27a" class="a-spin"/>' +
      '</svg>',
    matgo:
      '<svg viewBox="0 0 240 140" aria-hidden="true">' +
        '<defs>' +
          '<linearGradient id="mgFelt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2aa36c"/><stop offset="1" stop-color="#0a3a2a"/></linearGradient>' +
          '<linearGradient id="mgPaper" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#f0e2c2"/></linearGradient>' +
        '</defs>' +
        '<rect x="4" y="4" width="232" height="132" rx="12" fill="url(#mgFelt)"/>' +
        '<ellipse cx="120" cy="80" rx="102" ry="54" fill="rgba(0,0,0,.18)"/>' +
        '<g stroke="rgba(255,215,120,.35)" stroke-width="2" fill="none"><rect x="10" y="10" width="220" height="120" rx="9"/></g>' +
        /* 2월 매조 열끗 (뒤) */
        '<g transform="rotate(-17 62 80)">' +
          '<rect x="34" y="40" width="54" height="78" rx="6" fill="url(#mgPaper)" stroke="#1f2430" stroke-width="2"/>' +
          '<rect x="34" y="40" width="54" height="42" rx="6" fill="#f5a8c0"/>' +
          '<circle cx="46" cy="51" r="8" fill="#c2265a" stroke="#fff" stroke-width="1.3"/>' +
          '<text x="46" y="55" text-anchor="middle" font-size="10" font-weight="900" fill="#fff" font-family="sans-serif">2</text>' +
          '<text x="64" y="68" text-anchor="middle" font-size="22">🌸</text>' +
          '<rect x="52" y="80" width="22" height="13" rx="4" fill="#5b2bb8"/>' +
          '<text x="63" y="90" text-anchor="middle" font-size="9" font-weight="900" fill="#fff" font-family="sans-serif">열</text>' +
        '</g>' +
        /* 1월 송학 광 (가운데) */
        '<g transform="rotate(3 122 68)">' +
          '<rect x="92" y="28" width="62" height="88" rx="7" fill="url(#mgPaper)" stroke="#d9a514" stroke-width="2.6"/>' +
          '<rect x="92" y="28" width="62" height="46" rx="7" fill="#9fce7a"/>' +
          '<circle cx="105" cy="41" r="8.5" fill="#1f7a3a" stroke="#fff" stroke-width="1.3"/>' +
          '<text x="105" y="45" text-anchor="middle" font-size="10" font-weight="900" fill="#fff" font-family="sans-serif">1</text>' +
          '<text x="124" y="60" text-anchor="middle" font-size="24">🌲</text>' +
          '<circle cx="141" cy="42" r="9" fill="#c81e1e" stroke="#ffe27a" stroke-width="1.4"/>' +
          '<text x="141" y="46" text-anchor="middle" font-size="10" font-weight="900" fill="#fff" font-family="sans-serif">光</text>' +
          '<rect x="98" y="78" width="50" height="12" fill="#e2334c" transform="rotate(-4 123 84)"/>' +
          '<text x="123" y="87" text-anchor="middle" font-size="8.5" font-weight="900" fill="#fff" font-family="sans-serif">홍단</text>' +
          '<text x="122" y="108" text-anchor="middle" font-size="10" font-weight="800" fill="#2a2f45" font-family="sans-serif">송학</text>' +
        '</g>' +
        /* 11월 오동 쌍피 (앞) */
        '<g transform="rotate(19 188 88)">' +
          '<rect x="160" y="48" width="52" height="76" rx="6" fill="url(#mgPaper)" stroke="#1f2430" stroke-width="2"/>' +
          '<rect x="160" y="48" width="52" height="40" rx="6" fill="#c79ae8"/>' +
          '<circle cx="172" cy="59" r="8" fill="#6a2c9c" stroke="#fff" stroke-width="1.2"/>' +
          '<text x="172" y="62.5" text-anchor="middle" font-size="9" font-weight="900" fill="#fff" font-family="sans-serif">11</text>' +
          '<text x="188" y="80" text-anchor="middle" font-size="22">🪷</text>' +
          '<circle cx="198" cy="96" r="11" fill="#d81b60" stroke="#fff" stroke-width="1.4"/>' +
          '<text x="198" y="100" text-anchor="middle" font-size="9.5" font-weight="900" fill="#fff" font-family="sans-serif">쌍×2</text>' +
        '</g>' +
        /* 쪽! 배지 */
        '<g class="a-pulse">' +
          '<rect x="146" y="10" width="84" height="27" rx="11" fill="#ffd23d" stroke="#fff" stroke-width="2.2"/>' +
          '<text x="188" y="28.5" text-anchor="middle" font-size="15" font-weight="900" fill="#3a1a04" font-family="sans-serif">쪽! 피1장</text>' +
        '</g>' +
        '<path d="M20 112 l4 9 10 1 -7 7 2 10 -9 -5 -9 5 2 -10 -7 -7 10 -1z" fill="#ffe27a" class="a-spin"/>' +
        '<path d="M226 40 l3 7 8 1 -6 5 2 8 -7 -4 -7 4 2 -8 -6 -5 8 -1z" fill="#fff5b8" class="a-pulse"/>' +
      '</svg>',
    onecard:
      '<svg viewBox="0 0 240 140" aria-hidden="true">' +
        '<defs>' +
          '<linearGradient id="ocFelt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2bb07a"/><stop offset="1" stop-color="#073a2a"/></linearGradient>' +
          '<linearGradient id="ocPaper" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#e7ecf6"/></linearGradient>' +
          '<linearGradient id="ocRain" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe9f4"/><stop offset=".4" stop-color="#fff3c4"/><stop offset=".7" stop-color="#d9fff1"/><stop offset="1" stop-color="#dbe4ff"/></linearGradient>' +
        '</defs>' +
        '<rect x="4" y="4" width="232" height="132" rx="12" fill="url(#ocFelt)"/>' +
        '<ellipse cx="120" cy="80" rx="104" ry="54" fill="rgba(0,0,0,.16)"/>' +
        '<ellipse cx="120" cy="78" rx="94" ry="48" fill="none" stroke="rgba(255,214,107,.35)" stroke-width="2"/>' +
        /* ♥7 (뒤, 왼쪽) */
        '<g transform="rotate(-18 56 84)">' +
          '<rect x="30" y="42" width="52" height="76" rx="7" fill="url(#ocPaper)" stroke="#1c2438" stroke-width="2"/>' +
          '<text x="36" y="60" font-size="15" font-weight="900" fill="#d61c3c" font-family="sans-serif">7</text>' +
          '<text x="37" y="74" font-size="11" font-weight="900" fill="#d61c3c" font-family="sans-serif">♥</text>' +
          '<text x="56" y="86" text-anchor="middle" font-size="24" font-weight="900" fill="#d61c3c" font-family="sans-serif">♥</text>' +
          '<rect x="34" y="100" width="44" height="12" rx="6" fill="#5b21b6"/>' +
          '<text x="56" y="109" text-anchor="middle" font-size="8" font-weight="900" fill="#fff" font-family="sans-serif">무늬변경</text>' +
        '</g>' +
        /* ♠A (가운데) */
        '<g transform="rotate(2 122 70)">' +
          '<rect x="93" y="28" width="58" height="86" rx="8" fill="url(#ocPaper)" stroke="#c99a14" stroke-width="2.6"/>' +
          '<text x="99" y="48" font-size="18" font-weight="900" fill="#161f38" font-family="sans-serif">A</text>' +
          '<text x="100" y="62" font-size="12" font-weight="900" fill="#161f38" font-family="sans-serif">♠</text>' +
          '<text x="122" y="74" text-anchor="middle" font-size="30" font-weight="900" fill="#161f38" font-family="sans-serif">♠</text>' +
          '<rect x="97" y="94" width="50" height="14" rx="7" fill="#ffcf3d" stroke="#fff" stroke-width="1.2"/>' +
          '<text x="122" y="104" text-anchor="middle" font-size="9.5" font-weight="900" fill="#3a1a04" font-family="sans-serif">♠A +5</text>' +
        '</g>' +
        /* 컬러 조커 (오른쪽) */
        '<g transform="rotate(19 186 90)">' +
          '<rect x="160" y="50" width="52" height="76" rx="7" fill="url(#ocRain)" stroke="#b8860b" stroke-width="2.2"/>' +
          '<text x="187" y="78" text-anchor="middle" font-size="24">🃏</text>' +
          '<text x="186" y="94" text-anchor="middle" font-size="8" font-weight="900" fill="#0f1830" font-family="sans-serif">컬러 조커</text>' +
          '<rect x="164" y="104" width="44" height="12" rx="6" fill="#6d28d9"/>' +
          '<text x="186" y="113" text-anchor="middle" font-size="8" font-weight="900" fill="#fff" font-family="sans-serif">+7 공격</text>' +
        '</g>' +
        /* 📢 원카드! 배지 */
        '<g class="a-pulse">' +
          '<rect x="12" y="12" width="86" height="26" rx="11" fill="#ffd23d" stroke="#fff" stroke-width="2.2"/>' +
          '<text x="55" y="29.5" text-anchor="middle" font-size="13.5" font-weight="900" fill="#3a1a04" font-family="sans-serif">📢 원카드!</text>' +
        '</g>' +
        /* 공격 +2 배지 → ♠A 카드 리본으로 대체 (상단 배지와 겹침 방지) */
        '<g class="a-bob">' +
          '<rect x="86" y="112" width="64" height="22" rx="10" fill="#d61c3c" stroke="#ffd24d" stroke-width="1.8"/>' +
          '<text x="118" y="127" text-anchor="middle" font-size="11" font-weight="900" fill="#fff" font-family="sans-serif">⚠ 공격 +5</text>' +
        '</g>' +
        '<path d="M20 112 l4 9 10 1 -7 7 2 10 -9 -5 -9 5 2 -10 -7 -7 10 -1z" fill="#ffe27a" class="a-spin"/>' +
        '<path d="M226 42 l3 7 8 1 -6 5 2 8 -7 -4 -7 4 2 -8 -6 -5 8 -1z" fill="#fff5b8" class="a-pulse"/>' +
      '</svg>',
    fortress:
      '<svg viewBox="0 0 240 140" aria-hidden="true">' +
        '<defs>' +
          '<linearGradient id="ftSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4aa8f0"/><stop offset="1" stop-color="#c2eaff"/></linearGradient>' +
          '<linearGradient id="ftHill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fe07a"/><stop offset="1" stop-color="#3f8a3a"/></linearGradient>' +
        '</defs>' +
        '<rect width="240" height="140" rx="10" fill="url(#ftSky)"/>' +
        '<circle cx="202" cy="27" r="14" fill="#fff3a8"/>' +
        '<g fill="#fff" opacity=".85"><ellipse cx="44" cy="26" rx="16" ry="7"/><ellipse cx="56" cy="22" rx="11" ry="6"/><ellipse cx="150" cy="17" rx="13" ry="5.5"/></g>' +
        '<path d="M0 104 Q60 70 120 96 T240 90 V140 H0 Z" fill="url(#ftHill)"/>' +
        '<path d="M0 116 Q70 96 130 112 T240 108 V140 H0 Z" fill="#6b4426" opacity=".85"/>' +
        '<path d="M62 82 Q116 16 176 80" fill="none" stroke="#fff8c8" stroke-width="2.4" stroke-dasharray="5 5" stroke-linecap="round" class="a-dash"/>' +
        '<g class="a-bob">' +
          '<ellipse cx="48" cy="107" rx="19" ry="4" fill="rgba(0,0,0,.25)"/>' +
          '<rect x="57" y="75" width="21" height="9" rx="4.5" fill="#2c7a2a" stroke="#1b2238" stroke-width="1.8" transform="rotate(-38 58 80)"/>' +
          '<circle cx="37" cy="98" r="6.5" fill="#1b2238"/><circle cx="59" cy="98" r="6.5" fill="#1b2238"/>' +
          '<circle cx="37" cy="98" r="2.4" fill="#a5e88f"/><circle cx="59" cy="98" r="2.4" fill="#a5e88f"/>' +
          '<circle cx="48" cy="86" r="16" fill="#58c24a" stroke="#1b2238" stroke-width="2.4"/>' +
          '<path d="M33 80 a16 16 0 0 1 30 0 z" fill="#2c7a2a" stroke="#1b2238" stroke-width="1.8"/>' +
          '<circle cx="42" cy="87" r="5.6" fill="#fff" stroke="#1b2238" stroke-width="1.4"/><circle cx="55" cy="87" r="5.6" fill="#fff" stroke="#1b2238" stroke-width="1.4"/>' +
          '<circle cx="44" cy="86" r="2.6" fill="#1b2238"/><circle cx="57" cy="86" r="2.6" fill="#1b2238"/>' +
          '<path d="M45 96 q4 4 8 0" stroke="#1b2238" stroke-width="1.8" fill="none" stroke-linecap="round"/>' +
        '</g>' +
        '<g class="a-bob d2">' +
          '<ellipse cx="194" cy="107" rx="20" ry="4" fill="rgba(0,0,0,.25)"/>' +
          '<rect x="144" y="74" width="21" height="11" rx="5" fill="#9e2424" stroke="#1b2238" stroke-width="1.8" transform="rotate(214 164 80)"/>' +
          '<circle cx="183" cy="98" r="7" fill="#1b2238"/><circle cx="205" cy="98" r="7" fill="#1b2238"/>' +
          '<circle cx="183" cy="98" r="2.6" fill="#ffb3ad"/><circle cx="205" cy="98" r="2.6" fill="#ffb3ad"/>' +
          '<circle cx="194" cy="86" r="17" fill="#ef5350" stroke="#1b2238" stroke-width="2.4"/>' +
          '<path d="M178 80 a17 17 0 0 1 32 0" fill="none" stroke="#9e2424" stroke-width="5" stroke-linecap="round"/>' +
          '<circle cx="187" cy="87" r="5.8" fill="#fff" stroke="#1b2238" stroke-width="1.4"/><circle cx="201" cy="87" r="5.8" fill="#fff" stroke="#1b2238" stroke-width="1.4"/>' +
          '<circle cx="185" cy="87" r="2.6" fill="#1b2238"/><circle cx="199" cy="87" r="2.6" fill="#1b2238"/>' +
          '<path d="M191 96 q4 4 8 0" stroke="#1b2238" stroke-width="1.8" fill="none" stroke-linecap="round"/>' +
        '</g>' +
        '<g class="a-pulse">' +
          '<circle cx="116" cy="44" r="7" fill="#1f2937" stroke="#0b1020" stroke-width="2"/>' +
          '<circle cx="116" cy="44" r="3.4" fill="#ef4444"/>' +
          '<path d="M110 38 l-5 -5" stroke="#fde047" stroke-width="2.4" stroke-linecap="round"/>' +
          '<circle cx="104" cy="32" r="2.6" fill="#fde047"/>' +
        '</g>' +
        '<g class="a-zoom">' +
          '<circle cx="152" cy="94" r="14" fill="#ffcf66" opacity=".85"/>' +
          '<circle cx="152" cy="94" r="8" fill="#fff3b0"/>' +
          '<circle cx="143" cy="84" r="3.4" fill="#ff9f1c"/><circle cx="162" cy="83" r="3" fill="#ff9f1c"/><circle cx="164" cy="99" r="2.6" fill="#ff7b3a"/>' +
        '</g>' +
        '<path d="M214 42 l4 9 10 1 -7 7 2 10 -9 -5 -9 5 2 -10 -7 -7 10 -1z" fill="#ffe27a" class="a-spin"/>' +
      '</svg>',
    zombieroad:
      '<svg viewBox="0 0 240 140" aria-hidden="true">' +
        '<defs>' +
          '<linearGradient id="zrSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a1030"/><stop offset=".55" stop-color="#2b2060"/><stop offset="1" stop-color="#6a2f52"/></linearGradient>' +
          '<linearGradient id="zrGround" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3c3450"/><stop offset="1" stop-color="#120d1c"/></linearGradient>' +
          '<linearGradient id="zrCar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd27a"/><stop offset=".45" stop-color="#ff9a2e"/><stop offset="1" stop-color="#a8480c"/></linearGradient>' +
          '<radialGradient id="zrMoon" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#eaf2ff"/><stop offset=".7" stop-color="#bcd0f5"/><stop offset="1" stop-color="#8aa6e0" stop-opacity="0"/></radialGradient>' +
        '</defs>' +
        '<rect x="3" y="3" width="234" height="134" rx="13" fill="url(#zrSky)"/>' +
        '<circle cx="196" cy="34" r="26" fill="url(#zrMoon)" opacity=".55"/>' +
        '<circle cx="196" cy="34" r="15" fill="#e8f0ff"/>' +
        '<circle cx="191" cy="30" r="3.5" fill="#c4d0ea"/><circle cx="202" cy="38" r="4.5" fill="#c4d0ea"/>' +
        '<path d="M3 96 V76 h14 v-12 h10 v20 h12 v-26 h14 v16 h10 v-20 h16 v24 h14 v-14 h12 v8 h14 v-22 h16 v18 h12 v-10 h14 v20 h14 v-16 h12 v12 h16 v22 Z" fill="#0c1434"/>' +
        '<g fill="#ffcf6a" opacity=".75"><rect x="32" y="70" width="3" height="3"/><rect x="58" y="58" width="3" height="3"/><rect x="63" y="66" width="3" height="3"/><rect x="112" y="60" width="3" height="3"/><rect x="146" y="68" width="3" height="3"/><rect x="176" y="62" width="3" height="3"/></g>' +
        '<path d="M3 104 Q40 78 80 96 T160 92 T237 100 V137 H3 Z" fill="#141a3a"/>' +
        '<path d="M3 112 Q60 100 120 108 T237 104 V137 H3 Z" fill="url(#zrGround)"/>' +
        '<path d="M3 113 Q60 101 120 109 T237 105" fill="none" stroke="#8b93b8" stroke-width="2" opacity=".7"/>' +
        '<g fill="#4f7a33" class="a-bob d2"><circle cx="150" cy="92" r="5"/><rect x="146" y="96" width="8" height="14" rx="3"/><path d="M146 100 l-8 4 M154 100 l8 2" stroke="#4f7a33" stroke-width="3" stroke-linecap="round"/></g>' +
        '<g fill="#6fa347" class="a-bob d3"><circle cx="172" cy="90" r="6"/><rect x="167" y="95" width="10" height="17" rx="3"/><path d="M167 99 l-9 3 M177 99 l9 1" stroke="#6fa347" stroke-width="3.4" stroke-linecap="round"/><circle cx="170.5" cy="89" r="1.2" fill="#ff4646"/><circle cx="174" cy="89" r="1.2" fill="#ff4646"/></g>' +
        '<g class="a-flame"><path d="M62 106 L30 100 L62 94 Z" fill="#5ac8ff" opacity=".9"/><path d="M58 104 L40 100 L58 96 Z" fill="#fff3b0"/></g>' +
        '<g class="a-flame"><path d="M64 104 L38 113 L64 100 Z" fill="#ff8a2e" opacity=".85"/></g>' +
        '<g class="a-bob">' +
          '<rect x="56" y="66" width="66" height="34" rx="4" fill="url(#zrCar)" stroke="#fff" stroke-width="2"/>' +
          '<path d="M70 68 v30 M86 68 v30 M102 68 v30" stroke="rgba(0,0,0,.28)" stroke-width="2"/>' +
          '<rect x="62" y="72" width="54" height="5" rx="2.5" fill="rgba(255,255,255,.35)"/>' +
          '<path d="M122 100 V78 l8 -12 h22 l12 14 4 20 Z" fill="#e2323d" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>' +
          '<path d="M136 80 h14 l8 10 h-22 z" fill="#9fdcf5" stroke="#fff" stroke-width="1.2"/>' +
          '<rect x="160" y="92" width="8" height="5" rx="2" fill="#fff3b0"/>' +
          '<rect x="84" y="56" width="26" height="9" rx="3" fill="#2a3145" stroke="#fff" stroke-width="1.4"/>' +
          '<rect x="106" y="58" width="32" height="4" rx="2" fill="#b8c2d6"/>' +
          '<rect x="108" y="62" width="30" height="3" rx="1.5" fill="#8b96ac"/>' +
          '<g class="a-pulse"><circle cx="140" cy="60" r="6" fill="#fff3b0"/><path d="M140 60 l15 -6 M140 60 l16 0 M140 60 l14 7" stroke="#ffbe45" stroke-width="3" stroke-linecap="round"/></g>' +
          '<g><circle cx="76" cy="103" r="12" fill="#15161f" stroke="#fff" stroke-width="2"/><circle cx="76" cy="103" r="6" fill="#aab4c8"/><circle cx="76" cy="103" r="2.4" fill="#1c2133"/></g>' +
          '<g><circle cx="150" cy="103" r="12" fill="#15161f" stroke="#fff" stroke-width="2"/><circle cx="150" cy="103" r="6" fill="#aab4c8"/><circle cx="150" cy="103" r="2.4" fill="#1c2133"/></g>' +
        '</g>' +
        '<g class="a-bob d2"><circle cx="204" cy="92" r="7" fill="#7aae4c" stroke="#fff" stroke-width="1.6"/><rect x="197" y="98" width="14" height="18" rx="4" fill="#a23a3a" stroke="#fff" stroke-width="1.6"/><path d="M198 102 l-8 3 M210 102 l7 0" stroke="#7aae4c" stroke-width="4" stroke-linecap="round"/><circle cx="202" cy="91" r="1.6" fill="#ffcf3d"/><circle cx="206.5" cy="91" r="1.6" fill="#ffcf3d"/></g>' +
        '<g class="a-pulse"><rect x="176" y="12" width="56" height="20" rx="8" fill="#16a866" stroke="#fff" stroke-width="2"/><text x="204" y="26" text-anchor="middle" font-size="10.5" font-weight="900" fill="#fff" font-family="sans-serif">SAFE ZONE</text></g>' +
        '<path d="M20 112 l4 9 10 1 -7 7 2 10 -9 -5 -9 5 2 -10 -7 -7 10 -1z" fill="#ffe27a" class="a-spin"/>' +
      '</svg>',
    tetris:
      '<svg viewBox="0 0 240 140" aria-hidden="true">' +
        '<defs>' +
          '<linearGradient id="ttArtBg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a2270"/><stop offset="0.6" stop-color="#0c1240"/><stop offset="1" stop-color="#06091e"/></linearGradient>' +
          '<linearGradient id="ttArtFlash" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.5" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>' +
        '</defs>' +
        '<rect width="240" height="140" rx="10" fill="url(#ttArtBg)"/>' +
        '<path d="M72 10V130 M84 10V130 M96 10V130 M108 10V130 M120 10V130 M132 10V130 M144 10V130 M156 10V130 M168 10V130 M60 22H180 M60 34H180 M60 46H180 M60 58H180 M60 70H180 M60 82H180 M60 94H180 M60 106H180 M60 118H180" stroke="rgba(140,170,255,.16)" stroke-width=".8" fill="none"/>' +
        '<rect x="57" y="7" width="126" height="126" rx="7" fill="none" stroke="rgba(125,243,255,.55)" stroke-width="2"/>' +
        '<rect x="57" y="7" width="126" height="126" rx="7" fill="none" stroke="rgba(125,243,255,.22)" stroke-width="6" opacity=".5"/>' +
        '<rect x="60.8" y="58.8" width="10.4" height="10.4" rx="2.2" fill="#3b82f6" stroke="#1d4ed8" stroke-width="0.9"/>' +
        '<rect x="62.2" y="59.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="60.8" y="70.8" width="10.4" height="10.4" rx="2.2" fill="#4ade80" stroke="#15803d" stroke-width="0.9"/>' +
        '<rect x="62.2" y="71.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="72.8" y="70.8" width="10.4" height="10.4" rx="2.2" fill="#f43f5e" stroke="#9f1239" stroke-width="0.9"/>' +
        '<rect x="74.2" y="71.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="84.8" y="70.8" width="10.4" height="10.4" rx="2.2" fill="#fb923c" stroke="#c2410c" stroke-width="0.9"/>' +
        '<rect x="86.2" y="71.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="60.8" y="82.8" width="10.4" height="10.4" rx="2.2" fill="#22d3ee" stroke="#0e7490" stroke-width="0.9"/>' +
        '<rect x="62.2" y="83.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="72.8" y="82.8" width="10.4" height="10.4" rx="2.2" fill="#3b82f6" stroke="#1d4ed8" stroke-width="0.9"/>' +
        '<rect x="74.2" y="83.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="84.8" y="82.8" width="10.4" height="10.4" rx="2.2" fill="#a855f7" stroke="#6b21a8" stroke-width="0.9"/>' +
        '<rect x="86.2" y="83.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="96.8" y="82.8" width="10.4" height="10.4" rx="2.2" fill="#facc15" stroke="#a16207" stroke-width="0.9"/>' +
        '<rect x="98.2" y="83.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="108.8" y="82.8" width="10.4" height="10.4" rx="2.2" fill="#fb923c" stroke="#c2410c" stroke-width="0.9"/>' +
        '<rect x="110.2" y="83.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="120.8" y="82.8" width="10.4" height="10.4" rx="2.2" fill="#f43f5e" stroke="#9f1239" stroke-width="0.9"/>' +
        '<rect x="122.2" y="83.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="132.8" y="82.8" width="10.4" height="10.4" rx="2.2" fill="#3b82f6" stroke="#1d4ed8" stroke-width="0.9"/>' +
        '<rect x="134.2" y="83.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="144.8" y="82.8" width="10.4" height="10.4" rx="2.2" fill="#22d3ee" stroke="#0e7490" stroke-width="0.9"/>' +
        '<rect x="146.2" y="83.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="168.8" y="82.8" width="10.4" height="10.4" rx="2.2" fill="#facc15" stroke="#a16207" stroke-width="0.9"/>' +
        '<rect x="170.2" y="83.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="60.8" y="94.8" width="10.4" height="10.4" rx="2.2" fill="#22d3ee" stroke="#0e7490" stroke-width="0.9"/>' +
        '<rect x="62.2" y="95.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="72.8" y="94.8" width="10.4" height="10.4" rx="2.2" fill="#3b82f6" stroke="#1d4ed8" stroke-width="0.9"/>' +
        '<rect x="74.2" y="95.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="84.8" y="94.8" width="10.4" height="10.4" rx="2.2" fill="#a855f7" stroke="#6b21a8" stroke-width="0.9"/>' +
        '<rect x="86.2" y="95.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="96.8" y="94.8" width="10.4" height="10.4" rx="2.2" fill="#facc15" stroke="#a16207" stroke-width="0.9"/>' +
        '<rect x="98.2" y="95.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="108.8" y="94.8" width="10.4" height="10.4" rx="2.2" fill="#fb923c" stroke="#c2410c" stroke-width="0.9"/>' +
        '<rect x="110.2" y="95.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="120.8" y="94.8" width="10.4" height="10.4" rx="2.2" fill="#f43f5e" stroke="#9f1239" stroke-width="0.9"/>' +
        '<rect x="122.2" y="95.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="132.8" y="94.8" width="10.4" height="10.4" rx="2.2" fill="#3b82f6" stroke="#1d4ed8" stroke-width="0.9"/>' +
        '<rect x="134.2" y="95.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="144.8" y="94.8" width="10.4" height="10.4" rx="2.2" fill="#22d3ee" stroke="#0e7490" stroke-width="0.9"/>' +
        '<rect x="146.2" y="95.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="168.8" y="94.8" width="10.4" height="10.4" rx="2.2" fill="#facc15" stroke="#a16207" stroke-width="0.9"/>' +
        '<rect x="170.2" y="95.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="60.8" y="106.8" width="10.4" height="10.4" rx="2.2" fill="#22d3ee" stroke="#0e7490" stroke-width="0.9"/>' +
        '<rect x="62.2" y="107.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="72.8" y="106.8" width="10.4" height="10.4" rx="2.2" fill="#3b82f6" stroke="#1d4ed8" stroke-width="0.9"/>' +
        '<rect x="74.2" y="107.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="84.8" y="106.8" width="10.4" height="10.4" rx="2.2" fill="#a855f7" stroke="#6b21a8" stroke-width="0.9"/>' +
        '<rect x="86.2" y="107.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="96.8" y="106.8" width="10.4" height="10.4" rx="2.2" fill="#facc15" stroke="#a16207" stroke-width="0.9"/>' +
        '<rect x="98.2" y="107.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="108.8" y="106.8" width="10.4" height="10.4" rx="2.2" fill="#fb923c" stroke="#c2410c" stroke-width="0.9"/>' +
        '<rect x="110.2" y="107.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="120.8" y="106.8" width="10.4" height="10.4" rx="2.2" fill="#f43f5e" stroke="#9f1239" stroke-width="0.9"/>' +
        '<rect x="122.2" y="107.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="132.8" y="106.8" width="10.4" height="10.4" rx="2.2" fill="#3b82f6" stroke="#1d4ed8" stroke-width="0.9"/>' +
        '<rect x="134.2" y="107.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="144.8" y="106.8" width="10.4" height="10.4" rx="2.2" fill="#22d3ee" stroke="#0e7490" stroke-width="0.9"/>' +
        '<rect x="146.2" y="107.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="168.8" y="106.8" width="10.4" height="10.4" rx="2.2" fill="#facc15" stroke="#a16207" stroke-width="0.9"/>' +
        '<rect x="170.2" y="107.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="60.8" y="118.8" width="10.4" height="10.4" rx="2.2" fill="#22d3ee" stroke="#0e7490" stroke-width="0.9"/>' +
        '<rect x="62.2" y="119.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="72.8" y="118.8" width="10.4" height="10.4" rx="2.2" fill="#3b82f6" stroke="#1d4ed8" stroke-width="0.9"/>' +
        '<rect x="74.2" y="119.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="84.8" y="118.8" width="10.4" height="10.4" rx="2.2" fill="#a855f7" stroke="#6b21a8" stroke-width="0.9"/>' +
        '<rect x="86.2" y="119.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="96.8" y="118.8" width="10.4" height="10.4" rx="2.2" fill="#facc15" stroke="#a16207" stroke-width="0.9"/>' +
        '<rect x="98.2" y="119.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="108.8" y="118.8" width="10.4" height="10.4" rx="2.2" fill="#fb923c" stroke="#c2410c" stroke-width="0.9"/>' +
        '<rect x="110.2" y="119.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="120.8" y="118.8" width="10.4" height="10.4" rx="2.2" fill="#f43f5e" stroke="#9f1239" stroke-width="0.9"/>' +
        '<rect x="122.2" y="119.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="132.8" y="118.8" width="10.4" height="10.4" rx="2.2" fill="#3b82f6" stroke="#1d4ed8" stroke-width="0.9"/>' +
        '<rect x="134.2" y="119.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="144.8" y="118.8" width="10.4" height="10.4" rx="2.2" fill="#22d3ee" stroke="#0e7490" stroke-width="0.9"/>' +
        '<rect x="146.2" y="119.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="168.8" y="118.8" width="10.4" height="10.4" rx="2.2" fill="#facc15" stroke="#a16207" stroke-width="0.9"/>' +
        '<rect x="170.2" y="119.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="157.2" y="83.2" width="9.6" height="9.6" rx="2" fill="#22d3ee" fill-opacity=".18" stroke="#a5f3fc" stroke-width="1.1" stroke-dasharray="2.4 1.8"/>' +
        '<rect x="157.2" y="95.2" width="9.6" height="9.6" rx="2" fill="#22d3ee" fill-opacity=".18" stroke="#a5f3fc" stroke-width="1.1" stroke-dasharray="2.4 1.8"/>' +
        '<rect x="157.2" y="107.2" width="9.6" height="9.6" rx="2" fill="#22d3ee" fill-opacity=".18" stroke="#a5f3fc" stroke-width="1.1" stroke-dasharray="2.4 1.8"/>' +
        '<rect x="157.2" y="119.2" width="9.6" height="9.6" rx="2" fill="#22d3ee" fill-opacity=".18" stroke="#a5f3fc" stroke-width="1.1" stroke-dasharray="2.4 1.8"/>' +
        '<rect x="155.2" y="21.2" width="13.6" height="13.6" rx="3" fill="#22d3ee" opacity=".35"/>' +
        '<rect x="155.2" y="33.2" width="13.6" height="13.6" rx="3" fill="#22d3ee" opacity=".35"/>' +
        '<rect x="155.2" y="45.2" width="13.6" height="13.6" rx="3" fill="#22d3ee" opacity=".35"/>' +
        '<rect x="155.2" y="57.2" width="13.6" height="13.6" rx="3" fill="#22d3ee" opacity=".35"/>' +
        '<rect x="156.8" y="22.8" width="10.4" height="10.4" rx="2.2" fill="#22d3ee" stroke="#0e7490" stroke-width="0.9"/>' +
        '<rect x="158.2" y="23.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="156.8" y="34.8" width="10.4" height="10.4" rx="2.2" fill="#22d3ee" stroke="#0e7490" stroke-width="0.9"/>' +
        '<rect x="158.2" y="35.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="156.8" y="46.8" width="10.4" height="10.4" rx="2.2" fill="#22d3ee" stroke="#0e7490" stroke-width="0.9"/>' +
        '<rect x="158.2" y="47.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="156.8" y="58.8" width="10.4" height="10.4" rx="2.2" fill="#22d3ee" stroke="#0e7490" stroke-width="0.9"/>' +
        '<rect x="158.2" y="59.8" width="6.4" height="3.8" rx="1.2" fill="#ffffff" opacity=".55"/>' +
        '<rect x="60" y="119" width="120" height="10" fill="url(#ttArtFlash)" opacity=".85"/>' +
        '<rect x="60" y="118" width="120" height="12" fill="#7df3ff" opacity=".22"/>' +
        '<g class="a-pulse">' +
          '<circle cx="196" cy="88" r="5" fill="#ffe27a"/>' +
          '<circle cx="208" cy="102" r="3.4" fill="#7df3ff"/>' +
          '<circle cx="186" cy="112" r="3" fill="#ff8bd8"/>' +
        '</g>' +
        '<g class="a-bob">' +
          '<rect x="184" y="14" width="48" height="22" rx="11" fill="#ffc83d" stroke="#fff" stroke-width="1.8"/>' +
          '<text x="208" y="29" text-anchor="middle" font-size="10" font-weight="900" fill="#2a1502" font-family="sans-serif">TETRIS!</text>' +
        '</g>' +
        '<g class="a-bob d2">' +
          '<rect x="8" y="18" width="44" height="20" rx="10" fill="#1c2a66" stroke="#7df3ff" stroke-width="1.6"/>' +
          '<text x="30" y="32" text-anchor="middle" font-size="9" font-weight="900" fill="#a5f3fc" font-family="sans-serif">7-BAG</text>' +
        '</g>' +
        '<path d="M26 62 l3.5 8 9 .9 -6.6 6 1.9 8.8 -7.8 -4.5 -7.8 4.5 1.9 -8.8 -6.6 -6 9 -.9z" fill="#ffe27a" class="a-spin"/>' +
        '<path d="M214 52 l3 7 7.6 .8 -5.6 5 1.6 7.4 -6.6 -3.8 -6.6 3.8 1.6 -7.4 -5.6 -5 7.6 -.8z" fill="#7df3ff" class="a-pulse"/>' +
      '</svg>',
    bubblepop:
      '<svg viewBox="0 0 240 140" aria-hidden="true">' +
        '<defs>' +
          '<linearGradient id="bpArtBg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3fa"/><stop offset=".55" stop-color="#ffc7e4"/><stop offset="1" stop-color="#c7b3ff"/></linearGradient>' +
          '<radialGradient id="bpArtBub" cx="36%" cy="32%" r="72%"><stop offset="0" stop-color="#ffffff"/><stop offset=".42" stop-color="#bfeeff" stop-opacity=".75"/><stop offset="1" stop-color="#58b8ff" stop-opacity=".8"/></radialGradient>' +
          '<linearGradient id="bpArtPlat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd6e8"/><stop offset=".45" stop-color="#ff86b6"/><stop offset="1" stop-color="#c45288"/></linearGradient>' +
        '</defs>' +
        '<rect x="3" y="3" width="234" height="134" rx="13" fill="url(#bpArtBg)"/>' +
        '<circle cx="198" cy="30" r="26" fill="#fff9cf" opacity=".9"/><circle cx="198" cy="30" r="17" fill="#fffbe6"/>' +
        '<g fill="rgba(255,255,255,.72)"><circle cx="42" cy="30" r="11"/><circle cx="56" cy="24" r="14"/><circle cx="72" cy="31" r="10"/><rect x="33" y="27" width="48" height="13" rx="6.5"/></g>' +
        '<path d="M3 112 Q50 86 100 104 T200 98 T237 108 V137 H3 Z" fill="#ffd3e6"/>' +
        '<path d="M3 122 Q70 108 140 118 T237 114 V137 H3 Z" fill="#ffb8d6"/>' +
        '<g class="a-bob d2">' +
          '<rect x="24" y="96" width="88" height="14" rx="7" fill="url(#bpArtPlat)" stroke="#fff" stroke-width="2"/>' +
          '<rect x="32" y="99" width="60" height="3.4" rx="1.7" fill="rgba(255,255,255,.6)"/>' +
        '</g>' +
        '<g class="a-bob">' +
          '<ellipse cx="64" cy="95" rx="12" ry="4" fill="rgba(90,40,110,.18)"/>' +
          '<path d="M50 72 Q36 70 37 58 Q45 64 52 62" fill="#6fd88a" stroke="#2f6b4d" stroke-width="2" stroke-linejoin="round"/>' +
          '<path d="M56 54 l-4 -9 9 4z M64 50 l1 -10 7 8z" fill="#ffe27a" stroke="#c98a12" stroke-width="1.6" stroke-linejoin="round"/>' +
          '<ellipse cx="62" cy="80" rx="15" ry="17" fill="#7be495" stroke="#2f6b4d" stroke-width="2.2"/>' +
          '<ellipse cx="64" cy="83" rx="8.5" ry="10.5" fill="#e9ffe9"/>' +
          '<path d="M53 68 Q62 74 72 68 Q71 78 63 80 Q54 78 53 68z" fill="#7fd8ff" stroke="#2b7fb8" stroke-width="1.6"/>' +
          '<circle cx="63" cy="54" r="16" fill="#8ff0a8" stroke="#2f6b4d" stroke-width="2.2"/>' +
          '<ellipse cx="58" cy="46" rx="6" ry="3" fill="rgba(255,255,255,.6)"/>' +
          '<circle cx="56" cy="63" r="3" fill="rgba(255,150,185,.75)"/><circle cx="73" cy="63" r="2.6" fill="rgba(255,150,185,.75)"/>' +
          '<ellipse cx="68" cy="55" rx="5" ry="6" fill="#fff" stroke="#1c4034" stroke-width="1.8"/><ellipse cx="77" cy="55" rx="4.2" ry="5.4" fill="#fff" stroke="#1c4034" stroke-width="1.8"/>' +
          '<circle cx="69.6" cy="56" r="2.6" fill="#1c4034"/><circle cx="78" cy="56" r="2.2" fill="#1c4034"/><circle cx="70.4" cy="54.8" r="1" fill="#fff"/>' +
          '<ellipse cx="80" cy="65" rx="4" ry="4.4" fill="#ff9fbd" stroke="#8a2f52" stroke-width="1.6"/>' +
          '<ellipse cx="52" cy="93" rx="7" ry="4.4" fill="#ffe27a" stroke="#c98a12" stroke-width="1.6"/><ellipse cx="74" cy="93" rx="7" ry="4.4" fill="#ffe27a" stroke="#c98a12" stroke-width="1.6"/>' +
        '</g>' +
        '<g class="a-bob d3">' +
          '<circle cx="120" cy="52" r="24" fill="url(#bpArtBub)" stroke="#fff" stroke-width="2.4"/>' +
          '<path d="M103 45 A20 20 0 0 1 127 33" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/>' +
          '<ellipse cx="112" cy="40" rx="4.4" ry="2.6" transform="rotate(-25 112 40)" fill="#fff"/>' +
          '<ellipse cx="120" cy="57" rx="13" ry="12" fill="#ff7fb0" stroke="#9c3a68" stroke-width="2"/>' +
          '<ellipse cx="116" cy="52" rx="4" ry="2.4" fill="rgba(255,255,255,.6)"/>' +
          '<ellipse cx="116" cy="56" rx="3.4" ry="4" fill="#fff" stroke="#3a2440" stroke-width="1.4"/><ellipse cx="124" cy="56" rx="3.4" ry="4" fill="#fff" stroke="#3a2440" stroke-width="1.4"/>' +
          '<circle cx="116.8" cy="56.6" r="1.7" fill="#2b1a30"/><circle cx="124.8" cy="56.6" r="1.7" fill="#2b1a30"/>' +
          '<path d="M118 63 Q120 65.4 122.6 63" fill="none" stroke="#3a2440" stroke-width="1.5" stroke-linecap="round"/>' +
        '</g>' +
        '<g class="a-bob d2">' +
          '<circle cx="172" cy="74" r="15" fill="url(#bpArtBub)" stroke="#fff" stroke-width="2"/>' +
          '<path d="M161 68 A12 12 0 0 1 179 62" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>' +
          '<path d="M173 77 l2 -5 3 3 3 -3 2 5z" fill="#ffd23d" stroke="#a85f00" stroke-width="1.2"/><circle cx="179" cy="75" r="3" fill="#ff4d67"/><ellipse cx="178" cy="73.6" rx="1.2" ry=".8" fill="#fff"/>' +
        '</g>' +
        '<g class="a-pulse"><circle cx="210" cy="96" r="10" fill="#ff4d67" stroke="#8a1430" stroke-width="1.8"/><ellipse cx="206" cy="92" rx="3" ry="1.8" transform="rotate(-25 206 92)" fill="rgba(255,255,255,.7)"/><ellipse cx="213" cy="88" rx="4" ry="2.2" transform="rotate(-30 213 88)" fill="#5fcf6a"/></g>' +
        '<path d="M150 106 l3.6 8.4 9.2 .9 -6.8 6.2 2 9 -8 -4.7 -8 4.7 2 -9 -6.8 -6.2 9.2 -.9z" fill="#ffe27a" stroke="#c98a12" stroke-width="1.4" class="a-spin"/>' +
        '<g fill="#fff"><path d="M204 42 l2 4.6 5 .5 -3.8 3.4 1.1 4.9 -4.3 -2.5 -4.3 2.5 1.1 -4.9 -3.8 -3.4 5 -.5z" opacity=".9"/></g>' +
      '</svg>',
    desertprince:
      '<svg viewBox="0 0 240 140" aria-hidden="true">' +
        '<defs>' +
          '<linearGradient id="dpArtBg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd58e"/><stop offset=".48" stop-color="#ff9e6b"/><stop offset="1" stop-color="#6b3f86"/></linearGradient>' +
          '<linearGradient id="dpArtArch" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe2b0"/><stop offset=".5" stop-color="#e0a25c"/><stop offset="1" stop-color="#a8653a"/></linearGradient>' +
          '<linearGradient id="dpArtFloor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8b878"/><stop offset="1" stop-color="#8a4f2e"/></linearGradient>' +
          '<radialGradient id="dpArtSun" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff8d0"/><stop offset=".6" stop-color="#ffe27a"/><stop offset="1" stop-color="#ffbe45" stop-opacity="0"/></radialGradient>' +
        '</defs>' +
        '<rect x="3" y="3" width="234" height="134" rx="13" fill="url(#dpArtBg)"/>' +
        '<circle cx="56" cy="48" r="38" fill="url(#dpArtSun)" opacity=".85"/><circle cx="56" cy="48" r="19" fill="#fff3b8"/>' +
        '<g fill="#ffe9a8" opacity=".85"><path d="M20 26 l1.6 3.6 3.8 .4 -3 2.7 .9 3.8 -3.3 -2 -3.3 2 .9 -3.8 -3 -2.7 3.8 -.4z"/><path d="M104 16 l1.4 3 3.2 .3 -2.5 2.3 .8 3.2 -2.9 -1.7 -2.9 1.7 .8 -3.2 -2.5 -2.3 3.2 -.3z"/><circle cx="132" cy="30" r="1.6"/><circle cx="18" cy="60" r="1.4"/></g>' +
        '<path d="M3 98 Q44 74 88 90 T170 86 T237 96 V137 H3 Z" fill="#e8a25e"/>' +
        '<path d="M3 110 Q64 94 124 104 T237 100 V137 H3 Z" fill="#c97a4b"/>' +
        '<g fill="#5b3566" opacity=".8"><path d="M168 104 V78 Q168 66 180 66 Q192 66 192 78 V104 Z"/><path d="M200 104 V84 Q200 76 208 76 Q216 76 216 84 V104 Z"/><path d="M178 68 l2 -8 2 8z M206 76 l2 -7 2 7z"/></g>' +
        '<g class="a-bob d2"><path d="M196 104 V50 Q196 26 218 26 Q240 26 240 50 V104 Z" fill="url(#dpArtArch)" stroke="#5a3220" stroke-width="2.4"/><path d="M204 104 V54 Q204 38 218 38 Q232 38 232 54 V104 Z" fill="#3a2146"/><path d="M218 26 Q232 26 240 40 Q232 44 224 40 Q220 34 218 26z" fill="#ffd66b" stroke="#a06a00" stroke-width="1.4"/></g>' +
        '<rect x="3" y="104" width="234" height="33" fill="url(#dpArtFloor)"/>' +
        '<path d="M3 106 H237" stroke="#ffe4b8" stroke-width="2.4" opacity=".8"/>' +
        '<g fill="none" stroke="rgba(90,50,32,.45)" stroke-width="1.2"><path d="M24 112 h24 M60 112 h24 M96 112 h24 M132 112 h24"/><path d="M42 122 h24 M78 122 h24 M114 122 h24"/></g>' +
        '<g class="a-flame"><ellipse cx="168" cy="70" rx="26" ry="20" fill="rgba(255,200,80,.28)"/><path d="M168 80 Q158 70 164 60 Q168 66 168 54 Q176 64 174 70 Q178 74 168 80z" fill="#ffb02e"/><path d="M168 78 Q163 72 167 65 Q170 69 168 78z" fill="#fff3b0"/><rect x="164" y="79" width="8" height="14" rx="3" fill="#5a3220"/></g>' +
        '<g class="a-bob">' +
          '<path d="M100 104 Q92 92 86 96 Q94 82 104 84 L110 70 Q120 66 126 76 Q134 74 136 84 Q128 88 124 98 L122 104z" fill="#7a4bd6" stroke="#3c1f78" stroke-width="2" stroke-linejoin="round"/>' +
          '<ellipse cx="118" cy="86" rx="11" ry="15" fill="#fff1d6" stroke="#5a3220" stroke-width="2.2"/>' +
          '<path d="M108 92 Q118 98 128 92 L127 98 Q118 103 109 98z" fill="#e0455a" stroke="#7a1c2c" stroke-width="1.4"/>' +
          '<circle cx="121" cy="64" r="13" fill="#f2c48d" stroke="#5a3220" stroke-width="2.2"/>' +
          '<path d="M107 60 Q108 46 122 46 Q136 46 136 60 Q130 54 121 55 Q112 54 107 60z" fill="#fff6e6" stroke="#8a6a3a" stroke-width="2"/>' +
          '<path d="M121 47 Q128 34 136 30 Q132 42 127 49z" fill="#ffd66b" stroke="#a06a00" stroke-width="1.4"/>' +
          '<circle cx="116" cy="64" r="2" fill="#3a2018"/><circle cx="127" cy="64" r="2" fill="#3a2018"/>' +
          '<path d="M118 71 Q122 74 126 71" fill="none" stroke="#7a3a20" stroke-width="1.6" stroke-linecap="round"/>' +
          '<ellipse cx="112" cy="98" rx="7" ry="5" fill="#3b5fc9" stroke="#1c3478" stroke-width="1.8"/><ellipse cx="124" cy="100" rx="8" ry="4.6" fill="#3b5fc9" stroke="#1c3478" stroke-width="1.8"/>' +
          '<path d="M131 82 Q145 76 152 62 Q156 64 152 72 Q146 84 131 90z" fill="#eef4ff" stroke="#5a6a9a" stroke-width="1.8" stroke-linejoin="round"/>' +
          '<path d="M136 86 Q144 82 148 74" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>' +
          '<path d="M129 78 l7 -2 3 5 -7 3z" fill="#ffd66b" stroke="#a06a00" stroke-width="1.4"/>' +
        '</g>' +
        '<g class="a-pulse" fill="#ffe27a"><path d="M48 62 l2.4 5.6 6 .6 -4.6 4 1.4 6 -5.2 -3 -5.2 3 1.4 -6 -4.6 -4 6 -.6z"/></g>' +
        '<rect x="3" y="3" width="234" height="134" rx="13" fill="none" stroke="rgba(255,240,210,.5)" stroke-width="2"/>' +
      '</svg>',
  };

  var registry = new Map();
  var currentId = null;
  var currentGame = null;
  var pendingScroll = null;

  /* ── 전 게임 공통 일시정지 (Esc) ───────────────────
     각 게임의 rAF 루프는 타임스탬프에서 delta를 계산한다. 일시정지한 동안
     rAF 콜백을 붙잡아 두고, 다시 시작할 때 누적 오프셋을 빼서 게임마다
     따로 루프를 고치지 않아도 정확히 멈추고 자연스럽게 이어지게 한다. */
  var pauseState = { on: false, start: 0, offset: 0, overlay: null };
  var rafNative = window.requestAnimationFrame ? window.requestAnimationFrame.bind(window) : null;
  var cafNative = window.cancelAnimationFrame ? window.cancelAnimationFrame.bind(window) : null;
  var rafSeq = 1, rafRecs = {};
  function monoNow() { return (window.performance && window.performance.now) ? window.performance.now() : Date.now(); }
  if (rafNative) {
    window.requestAnimationFrame = function (cb) {
      if (typeof cb !== 'function') return rafNative(cb);
      var id = rafSeq++;
      var rec = { cb: cb, nativeId: 0, queued: false };
      rafRecs[id] = rec;
      if (pauseState.on) { rec.queued = true; return id; }
      rec.nativeId = rafNative(function (ts) {
        if (!rafRecs[id]) return;
        delete rafRecs[id];
        if (pauseState.on) { rec.queued = true; rec.nativeId = 0; rafRecs[id] = rec; return; }
        cb(ts - pauseState.offset);
      });
      return id;
    };
    window.cancelAnimationFrame = function (id) {
      var rec = rafRecs[id];
      if (!rec) { if (cafNative) cafNative(id); return; }
      delete rafRecs[id];
      if (rec.nativeId && cafNative) cafNative(rec.nativeId);
    };
  }

  function ensurePauseOverlay() {
    if (pauseState.overlay) return pauseState.overlay;
    var view = $('game-view');
    if (!view) return null;
    var ov = document.createElement('div');
    ov.id = 'pause-overlay';
    ov.className = 'pause-overlay';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-label', '일시정지');
    ov.innerHTML =
      '<div class="pause-card">' +
        '<div class="pause-ico" aria-hidden="true">⏸</div>' +
        '<h3>일시정지</h3>' +
        '<p><span class="kbd">Esc</span> 를 다시 누르거나 아래 버튼을 누르면 계속됩니다.</p>' +
        '<div class="pause-actions">' +
          '<button class="btn primary" type="button" id="pause-resume">▶ 계속하기</button>' +
          '<button class="btn" type="button" id="pause-home">← 게임 목록</button>' +
        '</div>' +
      '</div>';
    view.appendChild(ov);
    ov.querySelector('#pause-resume').addEventListener('click', function () { resumeGame(); });
    ov.querySelector('#pause-home').addEventListener('click', function () { resumeGame(); location.hash = '#/'; });
    pauseState.overlay = ov;
    return ov;
  }

  function pauseGame() {
    if (pauseState.on) return;
    if (!currentId || currentId === 'home') return;
    var view = $('game-view');
    if (!view || view.hidden) return;
    pauseState.on = true;
    pauseState.start = monoNow();
    document.body.classList.add('game-paused');
    var ov = ensurePauseOverlay();
    if (ov) ov.classList.add('show');
  }

  function resumeGame() {
    if (!pauseState.on) return;
    pauseState.offset += Math.max(0, monoNow() - pauseState.start);
    pauseState.on = false;
    document.body.classList.remove('game-paused');
    if (pauseState.overlay) pauseState.overlay.classList.remove('show');
    if (rafNative) {
      Object.keys(rafRecs).forEach(function (id) {
        var rec = rafRecs[id];
        if (!rec || !rec.queued) return;
        rec.queued = false;
        rec.nativeId = rafNative(function (ts) {
          if (!rafRecs[id]) return;
          delete rafRecs[id];
          if (pauseState.on) { rec.queued = true; rec.nativeId = 0; rafRecs[id] = rec; return; }
          rec.cb(ts - pauseState.offset);
        });
      });
    }
  }

  function resetPause() {
    if (pauseState.on) resumeGame();
    document.body.classList.remove('game-paused');
    if (pauseState.overlay) pauseState.overlay.classList.remove('show');
  }

  /* ── 저장하고 나가기 · 이어하기 안내 모달 ─────────────
     진행 중인 게임에서 나가려 하면 "현재 진행을 저장할까요?" 모달을 띄우고,
     저장된 진행이 있는 게임에 들어가면 "이어하기 / 처음부터" 안내를 띄운다.
     각 게임은 mount() 반환값의 save 훅(key·hasProgress·getState·summary·load·clear·saved·wantsEntryPrompt)으로 연결한다. */
  var saveModal = { open: false, kind: null, el: null, hooks: null, saved: null, snapshot: null, pendingHash: '#/', hashRevertOk: true };
  var leaveBypass = false;

  function currentSaveHooks() {
    return (currentGame && currentGame.save) ? currentGame.save : null;
  }
  function gameLabel(id) {
    var d = registry.get(id);
    return d ? ((d.emoji ? d.emoji + ' ' : '') + d.title) : String(id);
  }
  /* 모달이 떠 있는 동안 게임 루프를 멈춘다(공통 일시정지와 같은 장치, 일시정지 오버레이는 숨김) */
  function holdGameForModal() {
    if (!currentId || currentId === 'home') return;
    if (pauseState.on) {
      if (pauseState.overlay) pauseState.overlay.classList.remove('show');
      return;
    }
    pauseState.on = true;
    pauseState.start = monoNow();
    document.body.classList.add('game-paused');
    if (pauseState.overlay) pauseState.overlay.classList.remove('show');
  }
  function ensureSaveModal() {
    if (saveModal.el) return saveModal.el;
    var ov = document.createElement('div');
    ov.id = 'save-modal';
    ov.className = 'save-modal-overlay';
    ov.hidden = true;
    ov.innerHTML =
      '<div class="save-modal-card" role="dialog" aria-modal="true" aria-labelledby="save-modal-title">' +
        '<div class="save-modal-ico" id="save-modal-ico" aria-hidden="true">💾</div>' +
        '<h3 id="save-modal-title"></h3>' +
        '<p class="save-modal-game" id="save-modal-game"></p>' +
        '<p class="save-modal-sum" id="save-modal-sum"></p>' +
        '<div class="save-modal-actions" id="save-modal-actions"></div>' +
      '</div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
      if (!btn || !ov.contains(btn)) return;
      var act = btn.getAttribute('data-act');
      if (act === 'save') doSaveAndLeave();
      else if (act === 'skip') doLeaveWithoutSave();
      else if (act === 'stay') doStayInGame();
      else if (act === 'resume') doResumeEntry();
      else if (act === 'fresh') doFreshStart();
    });
    saveModal.el = ov;
    return ov;
  }
  function closeSaveModal() {
    saveModal.open = false;
    saveModal.kind = null;
    if (saveModal.el) {
      saveModal.el.classList.remove('show');
      saveModal.el.hidden = true;
    }
  }
  function fillSaveModal(kind, ico, title, game, sum, actionsHtml) {
    var ov = ensureSaveModal();
    $('save-modal-ico').textContent = ico;
    $('save-modal-title').textContent = title;
    $('save-modal-game').textContent = game;
    $('save-modal-sum').textContent = sum || '';
    $('save-modal-sum').hidden = !sum;
    $('save-modal-actions').innerHTML = actionsHtml;
    ov.setAttribute('data-kind', kind);
    ov.hidden = false;
    ov.classList.add('show');
    return ov;
  }
  function showExitModal(targetId, targetHash) {
    var hooks = currentSaveHooks();
    if (!hooks) return;
    var snap = null, sum = '';
    try { snap = hooks.getState ? hooks.getState() : null; } catch (e) { if (window.console) console.error(e); }
    try { sum = (snap && hooks.summary) ? hooks.summary(snap) : ''; } catch (e2) { sum = ''; }
    saveModal.open = true;
    saveModal.kind = 'exit';
    saveModal.hooks = hooks;
    saveModal.saved = null;
    saveModal.snapshot = snap;
    saveModal.pendingHash = targetHash || '#/';
    holdGameForModal();
    fillSaveModal('exit', '💾', '현재 진행을 저장할까요?', gameLabel(currentId), sum,
      '<button class="btn primary sm-save" type="button" data-act="save">💾 저장하고 나가기</button>' +
      '<div class="save-modal-row">' +
        '<button class="btn sm-skip" type="button" data-act="skip">그냥 나가기</button>' +
        '<button class="btn go sm-stay" type="button" data-act="stay">▶ 계속하기</button>' +
      '</div>');
    gaEvent('exit_prompt', { game_id: currentId });
    window.setTimeout(function () {
      var el = saveModal.el && saveModal.el.querySelector('[data-act="stay"]');
      if (el && saveModal.open) { try { el.focus({ preventScroll: true }); } catch (e3) {} }
    }, 40);
  }
  function showResumeModal(def, hooks, saved) {
    var sum = '';
    try { sum = (hooks && hooks.summary) ? hooks.summary(saved) : ''; } catch (e) { sum = ''; }
    saveModal.open = true;
    saveModal.kind = 'resume';
    saveModal.hooks = hooks;
    saveModal.saved = saved;
    saveModal.snapshot = null;
    holdGameForModal();
    fillSaveModal('resume', '💾', '저장된 게임이 있어요', (def.emoji ? def.emoji + ' ' : '') + def.title, sum,
      '<button class="btn primary sm-resume" type="button" data-act="resume">▶ 이어하기</button>' +
      '<button class="btn sm-fresh" type="button" data-act="fresh">🔄 처음부터</button>');
    gaEvent('resume_prompt', { game_id: def.id });
    window.setTimeout(function () {
      var el = saveModal.el && saveModal.el.querySelector('[data-act="resume"]');
      if (el && saveModal.open) { try { el.focus({ preventScroll: true }); } catch (e3) {} }
    }, 40);
  }
  function doStayInGame() {
    if (!saveModal.open) return;
    var gid = currentId;
    closeSaveModal();
    if (!saveModal.hashRevertOk && currentId && currentId !== 'home' && location.hash !== '#/' + currentId) {
      history.replaceState(null, '', '#/' + currentId);
    }
    saveModal.hashRevertOk = true;
    resumeGame();
    gaEvent('exit_prompt_stay', { game_id: gid });
  }
  /* 저장/포기 선택 후 실제로 이동한다. 주소가 이미 목표와 같으면(히스토리 복원 실패 등) route()를 직접 부른다 */
  function leaveTo(target) {
    leaveBypass = true;
    if ((location.hash || '') === target) route();
    else location.hash = target;
  }
  function doSaveAndLeave() {
    if (!saveModal.open) return;
    var gid = currentId;
    var hooks = saveModal.hooks;
    try {
      var st = saveModal.snapshot || (hooks && hooks.getState ? hooks.getState() : null);
      if (hooks && hooks.key && st) {
        storage.set(hooks.key, st);
        gaEvent('progress_save', { game_id: gid });
      }
    } catch (e) { if (window.console) console.error(e); }
    var target = saveModal.pendingHash || '#/';
    closeSaveModal();
    leaveTo(target);
  }
  function doLeaveWithoutSave() {
    if (!saveModal.open) return;
    var gid = currentId;
    var target = saveModal.pendingHash || '#/';
    closeSaveModal();
    gaEvent('exit_prompt_skip', { game_id: gid });
    leaveTo(target);
  }
  function doResumeEntry() {
    if (!saveModal.open) return;
    var hooks = saveModal.hooks, saved = saveModal.saved, gid = currentId;
    closeSaveModal();
    try { if (hooks && hooks.load && saved) hooks.load(saved); } catch (e) { if (window.console) console.error(e); }
    resumeGame();
    gaEvent('progress_resume', { game_id: gid });
  }
  function doFreshStart() {
    if (!saveModal.open) return;
    var hooks = saveModal.hooks, gid = currentId;
    closeSaveModal();
    try { if (hooks && hooks.clear) hooks.clear(); } catch (e) {}
    resumeGame();
    gaEvent('progress_fresh', { game_id: gid });
  }

  var Arcade = window.Arcade = {
    assetVersion: ASSET_VER,
    versionedAsset: versionedAsset,
    loadGameScript: loadGameScript,
    storage: storage,
    fmtTime: fmtTime,
    fmtNumber: fmtNumber,
    isPaused: function () { return pauseState.on; },
    pause: function () { pauseGame(); },
    resume: function () { resumeGame(); },
    togglePause: function () { if (pauseState.on) resumeGame(); else pauseGame(); },
    escGuard: null,
    setEscGuard: function (fn) { Arcade.escGuard = (typeof fn === 'function') ? fn : null; },
    register: function (def) {
      if (!def || !def.id) return;
      registry.set(def.id, def);
      // 스크립트 실행 순서가 엇갈려 홈이 먼저(비어 있게) 그려진 경우를 바로잡는다
      if (document.readyState === 'loading') return;
      var homeEl = $('home-view');
      if (homeEl && homeEl.hidden) return;
      var want = (location.hash || '').indexOf('#/') === 0 ? location.hash.slice(2).replace(/\/+$/, '') : '';
      if (want && want === def.id) {
        currentId = null;
        route();
        return;
      }
      renderHome();
    },
    games: registry
  };

  function $(id) { return document.getElementById(id); }

  /* ── 홈 장르별 분류 (33종 · 5개 장르 + 상단 필터 탭) ───── */
  var GENRES = [
    { id: 'action', label: '🎯 액션 · 슈팅', tab: '🎯 액션·슈팅', ids: ['action', 'blade', 'desertprince', 'maze', 'crowd', 'shooter', 'defender', 'canyonhawk', 'steelranger', 'hydrostrike'] },
    { id: 'sports', label: '🏅 스포츠 · 당구', tab: '🏅 스포츠', ids: ['freekick', 'homerun', 'pitching', 'pingpong', 'slamdunk', 'billiards3', 'billiards4'] },
    { id: 'board', label: '♟️ 보드 · 카드', tab: '♟️ 보드·카드', ids: ['janggi', 'omok', 'matgo', 'onecard'] },
    { id: 'puzzle', label: '🧩 퍼즐 · 두뇌', tab: '🧩 퍼즐·두뇌', ids: ['word', 'spot', 'mines', 'rescue', 'puzzlebubble', 'tetris' ] },
    { id: 'strategy', label: '🏰 전략 · 아케이드', tab: '🏰 전략·아케이드', ids: ['tower', 'ageofwar', 'racing', 'sled', 'brick', 'bubblepop', 'fishing', 'fortress' , 'zombieroad'] }
  ];
  var activeGenre = 'all';

  function buildCard(g) {
    var best = storage.get(g.bestKey, null);
    var has = best !== null && best !== undefined;
    var badgeText = has ? ('🏆 ' + g.formatBest(best)) : '첫 도전';

    var card = document.createElement('a');
    card.className = 'game-card';
    card.href = '#/' + g.id;
    card.setAttribute('aria-label', g.title + ' 플레이하기');

    var tags = (g.tags || []).map(function (t) {
      return '<span class="tag">' + t + '</span>';
    }).join('');

    var artSvg = ART[g.id] || ART[g.theme];
    var artHtml = artSvg
      ? '<div class="th-art">' + artSvg + '</div>'
      : '<span class="th-emoji" aria-hidden="true">' + g.emoji + '</span>';

    card.innerHTML =
      '<div class="game-thumb theme-' + g.theme + '">' +
        artHtml +
        '<span class="best-badge' + (has ? '' : ' empty') + '">' + badgeText + '</span>' +
      '</div>' +
      '<div class="game-body">' +
        '<div class="game-title-row">' +
          '<h3 class="game-title">' + g.title + '</h3>' +
          '<div class="game-tags">' + tags + '</div>' +
        '</div>' +
        '<p class="game-desc">' + g.desc + '</p>' +
        '<span class="game-cta">지금 플레이 <span aria-hidden="true">→</span></span>' +
      '</div>';
    return card;
  }

  function renderHome() {
    var wrap = $('game-grid');
    if (!wrap) return;
    wrap.innerHTML = '';

    // 장르별 묶음 — 목록에 빠진 게임이 생기면 '기타'로 모아 누락을 막는다.
    var used = Object.create(null);
    var groups = GENRES.map(function (genre) {
      var list = [];
      genre.ids.forEach(function (id) {
        var g = registry.get(id);
        if (g && !used[id]) { used[id] = true; list.push(g); }
      });
      return { id: genre.id, label: genre.label, tab: genre.tab, list: list };
    }).filter(function (genre) { return genre.list.length > 0; });
    var rest = [];
    registry.forEach(function (g) {
      if (!used[g.id]) { used[g.id] = true; rest.push(g); }
    });
    if (rest.length) groups.push({ id: 'etc', label: '🎮 기타 · 아케이드', tab: '🎮 기타', list: rest });

    // 상단 필터 탭 (전체 + 장르별)
    var tabsEl = $('genre-tabs');
    if (tabsEl) {
      var tabs = [{ id: 'all', tab: '전체', count: registry.size }].concat(groups.map(function (genre) {
        return { id: genre.id, tab: genre.tab, count: genre.list.length };
      }));
      tabsEl.innerHTML = tabs.map(function (t) {
        return '<button type="button" class="genre-tab" data-genre="' + t.id + '" aria-pressed="false">' +
          t.tab + ' <span class="genre-count">' + t.count + '</span></button>';
      }).join('');
    }

    // 장르 섹션 (섹션 헤더 + 카드 그리드)
    groups.forEach(function (genre) {
      var sec = document.createElement('section');
      sec.className = 'genre-section';
      sec.setAttribute('data-genre', genre.id);
      sec.setAttribute('aria-label', genre.label);

      var head = document.createElement('div');
      head.className = 'genre-head';
      head.innerHTML = '<h3>' + genre.label + '</h3><span class="genre-sub">' + genre.list.length + '종</span>';
      sec.appendChild(head);

      var grid = document.createElement('div');
      grid.className = 'game-grid';
      genre.list.forEach(function (g) { grid.appendChild(buildCard(g)); });
      sec.appendChild(grid);

      wrap.appendChild(sec);
    });

    applyGenreFilter();
  }

  function applyGenreFilter() {
    var wrap = $('game-grid');
    var tabsEl = $('genre-tabs');
    if (tabsEl) {
      Array.prototype.forEach.call(tabsEl.querySelectorAll('.genre-tab'), function (btn) {
        var on = btn.getAttribute('data-genre') === activeGenre;
        btn.classList.toggle('is-active', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
    if (!wrap) return;
    Array.prototype.forEach.call(wrap.querySelectorAll('.genre-section'), function (sec) {
      sec.hidden = !(activeGenre === 'all' || sec.getAttribute('data-genre') === activeGenre);
    });
  }

  function selectGenre(id) {
    activeGenre = id || 'all';
    applyGenreFilter();
  }

  /* ── 게임 방법을 PC 2단 화면에서는 오른쪽 패널 아래로 옮긴다 ── */
  var guideAnchor = null;
  var wideQuery = null;
  var ROOT_CLASS_RE = /(^|\s)(ac|bl|cw|mz|sh|rc|sl|td|ms|rs|sp3|bb|bp|dp|pb|fm|fs|gd|jg|om|b3|b4|wd|ao|fk|hr|pp|sd|pt|mg|oc|ft|zr|tt)-root(\s|$)/;
  function gameRootEl() {
    var mount = $('game-mount');
    if (!mount) return null;
    var shell = mount.querySelector('.game-shell') || mount;
    for (var i = 0; i < shell.children.length; i++) {
      var el = shell.children[i];
      if (ROOT_CLASS_RE.test(el.className || '')) return el;
    }
    return null;
  }
  function placeGuide() {
    var guideEl = $('game-guide');
    if (!guideEl) return;
    if (!guideAnchor) {
      guideAnchor = { parent: guideEl.parentNode, next: guideEl.nextSibling };
    }
    /* 전체화면에서는 버튼키 안내를 게임 화면 맨 아래 한 줄 바(.mame-screen 마지막 항목)로 */
    if (document.body.classList.contains('fs-on')) {
      var screenEl = document.querySelector('#mame-cab .mame-screen');
      if (screenEl) {
        if (guideEl.parentNode !== screenEl) screenEl.appendChild(guideEl);
        guideEl.classList.add('in-panel');
        return;
      }
    }
    var wide = !!(wideQuery && wideQuery.matches);
    var rootEl = gameRootEl();
    if (wide && rootEl && currentId && currentId !== 'home') {
      if (guideEl.parentNode !== rootEl) rootEl.appendChild(guideEl);
      guideEl.classList.add('in-panel');
    } else {
      if (guideEl.parentNode !== guideAnchor.parent) guideAnchor.parent.insertBefore(guideEl, guideAnchor.next);
      guideEl.classList.remove('in-panel');
    }
  }
  function restoreGuide() {
    var guideEl = $('game-guide');
    if (guideEl && guideAnchor) {
      if (guideEl.parentNode !== guideAnchor.parent) guideAnchor.parent.insertBefore(guideEl, guideAnchor.next);
      guideEl.innerHTML = '';
      guideEl.className = 'game-guide';
    }
  }

  function teardown() {
    closeSaveModal();
    resetPause();
    Arcade.escGuard = null;
    if (currentGame && typeof currentGame.destroy === 'function') {
      try { currentGame.destroy(); } catch (e) { if (window.console) console.error(e); }
    }
    currentGame = null;
    var mountEl = $('game-mount');
    restoreGuide();
    if (mountEl) mountEl.innerHTML = '';
  }

  /* ── 큰 화면 / 전체화면 토글 ─────────────────────── */
  function updateFsBtn() {
    var btn = $('btn-fullscreen');
    if (!btn) return;
    var on = (fsElement() && fsElement() === $('game-view')) || document.body.classList.contains('game-zoomed');
    btn.textContent = on ? '✕ 원래 크기' : '⛶ 큰 화면';
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    fsSyncMode();
  }

  /* ── 전체화면(큰 화면) 자동 맞춤 ─────────────────────────────
     전체화면에서는 화면 높이(100dvh)가 정해져 있으므로,
     상단바·제목·HUD·하단 버튼키 바를 뺀 나머지 공간에
     게임판(캔버스)은 비율 그대로 최대한 크게, 오른쪽 조작 패널·설명은
     잘리지 않게 배율(zoom)을 줄여 한 화면에 모두 들어가게 한다. */
  var fsFitTimer = 0;
  var fsLastFit = 0;
  var fsTouched = [];
  var fsObs = null;

  function fsTrack(el, prop, val) {
    if (!el || !el.style) return;
    el.style.setProperty(prop, val, 'important');
    for (var i = 0; i < fsTouched.length; i++) {
      if (fsTouched[i].el === el && fsTouched[i].prop === prop) return;
    }
    fsTouched.push({ el: el, prop: prop });
  }
  function fsUntrack(el, prop) {
    for (var i = fsTouched.length - 1; i >= 0; i--) {
      if (fsTouched[i].el === el && fsTouched[i].prop === prop) {
        try { el.style.removeProperty(prop); } catch (e) {}
        fsTouched.splice(i, 1);
      }
    }
  }
  function fsResetTouched() {
    for (var i = 0; i < fsTouched.length; i++) {
      try { fsTouched[i].el.style.removeProperty(fsTouched[i].prop); } catch (e) {}
    }
    fsTouched = [];
  }
  function fsVisible(el) {
    if (!el || !el.getBoundingClientRect) return false;
    var cs = window.getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return false;
    var r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  }
  var FS_STAGE_RE = /(^|\s)([a-z0-9]+-stage-wrap|ms-wrap|sp3-wrap)(\s|$)/;
  function fsFindStage(root) {
    var kids = root.children, i;
    for (i = 0; i < kids.length; i++) {
      if (FS_STAGE_RE.test(kids[i].className || '') && fsVisible(kids[i])) return kids[i];
    }
    var nested = root.querySelector('.ft-stage-wrap');
    if (nested && fsVisible(nested)) return nested;
    var board = root.querySelector('.wd-board');
    if (board && fsVisible(board)) return board;
    return null;
  }
  function fsFlowItems(root) {
    var out = [];
    (function walk(el) {
      for (var i = 0; i < el.children.length; i++) {
        var c = el.children[i];
        var cls = typeof c.className === 'string' ? c.className : '';
        if (c.id === 'game-guide' || /game-guide|result-overlay/.test(cls)) continue;
        var cs = window.getComputedStyle(c);
        if (cs.display === 'none' || cs.visibility === 'hidden') continue;
        if (cs.position === 'absolute' || cs.position === 'fixed') continue;
        if (cs.display === 'contents') { walk(c); continue; }
        var r = c.getBoundingClientRect();
        if (r.width < 1 || r.height < 1) continue;
        out.push(c);
      }
    })(root);
    return out;
  }
  function fsContentBottom(items) {
    var m = 0;
    for (var i = 0; i < items.length; i++) {
      var r = items[i].getBoundingClientRect();
      if (r.bottom > m) m = r.bottom;
    }
    return m;
  }
  function fsSetZoom(els, z) {
    for (var i = 0; i < els.length; i++) {
      if (z >= 0.995) fsUntrack(els[i], 'zoom');
      else fsTrack(els[i], 'zoom', Math.max(0.25, z).toFixed(3));
    }
  }
  function fsAspect(stage) {
    var cs = window.getComputedStyle(stage);
    var ar = (cs.aspectRatio || 'auto').trim();
    var r = 0;
    if (ar && ar !== 'auto') {
      if (ar.indexOf('/') >= 0) {
        var p = ar.split('/');
        var a = parseFloat(p[0]), b = parseFloat(p[1]);
        if (a > 0 && b > 0) r = a / b;
      } else {
        var v = parseFloat(ar);
        if (v > 0) r = v;
      }
    }
    if (!r) {
      var rect = stage.getBoundingClientRect();
      if (rect.width > 1 && rect.height > 1) r = rect.width / rect.height;
    }
    return r || 1.6;
  }
  function fsFitWidth(stage, availH, availW) {
    if (availH < 40) availH = 40;
    var cs = window.getComputedStyle(stage);
    var r = fsAspect(stage);
    var w;
    if (cs.boxSizing === 'border-box' || (cs.aspectRatio || 'auto') === 'auto') {
      w = availH * r;
    } else {
      var bx = (parseFloat(cs.borderLeftWidth) || 0) + (parseFloat(cs.borderRightWidth) || 0) +
               (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
      var by = (parseFloat(cs.borderTopWidth) || 0) + (parseFloat(cs.borderBottomWidth) || 0) +
               (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
      w = (availH - by) * r + bx;
    }
    if (w > availW) w = availW;
    return Math.max(60, Math.floor(w));
  }
  function fsApplyStageWidth(root, stage, w) {
    w = Math.max(120, Math.floor(w));
    if (root.classList.contains('zr-root')) { fsTrack(root, '--zr-vw', w + 'px'); return; }
    if (stage.classList.contains('wd-board')) return;  /* 낱말퍼즐 판 크기는 --cell 로 정해진다 */
    fsTrack(stage, 'max-width', w + 'px');
  }
  function fsZoomToFit(els, limitTop, limitBottom, minZoom, maxIter) {
    if (!els || !els.length) return 1;
    minZoom = minZoom || 0.4;
    maxIter = maxIter || 5;
    var budget = limitBottom - limitTop;
    if (budget <= 0) return 1;
    var zoom = 1;
    for (var i = 0; i < maxIter; i++) {
      var extent = fsContentBottom(els) - limitTop;
      if (extent <= budget + 0.5) break;
      var next = zoom * (budget / extent) * 0.985;
      if (next >= zoom - 0.004) break;
      zoom = Math.max(minZoom, next);
      fsSetZoom(els, zoom);
    }
    return zoom;
  }
  /* 아주 낮은 화면(폰 가로 전체화면 등)처럼 어떻게 줄여도 한 화면에 안 들어가는 경우:
     내용이 잘려 닿지 못하는 것보다는 게임 영역 안에서 스크롤이라도 되게 둔다 */
  function fsAllowScrollIfOver(root, limitBottom) {
    try {
      if (fsContentBottom(fsFlowItems(root)) > limitBottom + 1) fsTrack(root, 'overflow-y', 'auto');
    } catch (e) {}
  }
  function fsFitWord(root, rootCS, rootRect, availH, availW, gapRow, limitBottom) {
    var board = root.querySelector('.wd-board');
    var side = root.querySelector('.wd-side');
    if (!board || !fsVisible(board)) return;
    var isGrid = (rootCS.display === 'grid' || rootCS.display === 'inline-grid');
    var others = [];
    if (isGrid) {
      if (side && fsVisible(side)) others.push(side);
    } else {
      [].forEach.call(root.querySelectorAll('.wd-toprow, .wd-tiles, .wd-hintbar, .wd-tabs, .wd-opts'), function (el) {
        if (fsVisible(el)) others.push(el);
      });
    }
    /* 게임판 높이를 뺀 나머지 공간에 패널을 맞춘다 (게임판은 그대로 두고, 패널만 zoom) */
    fsZoomToFit(others, rootRect.top, limitBottom, 0.38, 10);
    /* 그래도 남는 넘침이 있으면 게임판 말고 나머지 패널을 한 번 더 조인다 */
    var guard = 0;
    while (fsContentBottom(fsFlowItems(root)) > limitBottom + 1 && guard++ < 4) {
      var z = 1;
      for (var i = 0; i < others.length; i++) {
        var cz = parseFloat(window.getComputedStyle(others[i]).zoom) || 1;
        if (cz < z) z = cz;
      }
      if (z <= 0.38) break;
      fsSetZoom(others, Math.max(0.38, z * 0.94));
    }
  }
  function fsFit() {
    fsFitTimer = 0;
    fsLastFit = Date.now();
    try { fsFitCore(); } catch (e) { if (window.console) console.error(e); }
  }
  function fsFitCore() {
    if (!document.body.classList.contains('fs-on')) return;
    var view = $('game-view'), mount = $('game-mount'), root = gameRootEl();
    if (!view || !mount || !root) return;
    fsResetTouched();
    if (!fsVisible(root)) return;
    var rootRect = root.getBoundingClientRect();
    var mountRect = mount.getBoundingClientRect();
    var availH = Math.floor(mountRect.bottom - rootRect.top);
    var availW = Math.floor(rootRect.width);
    if (availH < 60 || availW < 80) return;
    var rootCS = window.getComputedStyle(root);
    var gapRow = parseFloat(rootCS.rowGap) || 0;
    var limitBottom = rootRect.top + availH;

    /* 좀비 로드: PC 는 --zr-vw 하나로 캔버스·정비 시트 폭이 함께 정해지고,
       모바일은 두 요소가 width:100% 라 max-width 로 줄인다 → 이분 탐색으로 최대 폭 */
    if (root.classList.contains('zr-root')) {
      var zrWide = !!(wideQuery && wideQuery.matches);
      var zrTargets = [root.querySelector('.zr-stage-wrap'), root.querySelector('.zr-gsheet')].filter(function (e) { return e && fsVisible(e); });
      var lo = 140, hi = Math.max(140, availW), best = lo;
      for (var bi = 0; bi < 9; bi++) {
        var mid = Math.round((lo + hi) / 2);
        if (zrWide) fsTrack(root, '--zr-vw', mid + 'px');
        else for (var zt = 0; zt < zrTargets.length; zt++) fsTrack(zrTargets[zt], 'max-width', mid + 'px');
        if (fsContentBottom(fsFlowItems(root)) <= limitBottom + 0.5) { best = mid; lo = mid; }
        else hi = mid;
        if (hi - lo <= 2) break;
      }
      if (zrWide) fsTrack(root, '--zr-vw', best + 'px');
      else for (var zt2 = 0; zt2 < zrTargets.length; zt2++) fsTrack(zrTargets[zt2], 'max-width', best + 'px');
      fsAllowScrollIfOver(root, limitBottom);
      return;
    }

    /* 낱말퍼즐: 글자판 크기는 word.js 가 창 높이에 맞춰 정하므로,
       여기서는 오른쪽 타일·옵션 패널(모바일은 판 아래 패널들)만 zoom 으로 맞춘다 */
    if (root.classList.contains('wd-root')) {
      fsFitWord(root, rootCS, rootRect, availH, availW, gapRow, limitBottom);
      fsAllowScrollIfOver(root, limitBottom);
      return;
    }

    var stage = fsFindStage(root);
    if (!stage) {
      fsZoomToFit(fsFlowItems(root), rootRect.top, limitBottom, 0.45);
      fsAllowScrollIfOver(root, limitBottom);
      return;
    }
    /* 게임판을 담고 있는 root 자식(그리드의 행·열 배치 기준) */
    var stageCol = stage;
    if (stage.parentElement !== root) {
      var p = stage.parentElement;
      while (p && p.parentElement !== root) p = p.parentElement;
      if (p && p !== root) stageCol = p;
    }
    var items = fsFlowItems(root);
    if (items.indexOf(stageCol) < 0) {
      stageCol = stage;
      if (items.indexOf(stageCol) < 0) items.unshift(stageCol);
    }
    var others = items.filter(function (c) { return c !== stageCol; });
    var stageColRect = stageCol.getBoundingClientRect();
    var gridCols = (rootCS.display === 'grid' || rootCS.display === 'inline-grid')
      ? (rootCS.gridTemplateColumns || '').split(' ').filter(function (x) { return parseFloat(x) > 0; }).map(parseFloat)
      : [];
    var isGrid2 = gridCols.length >= 2 && stageColRect.width < availW * 0.94;

    if (isGrid2) {
      var aside = [], below = [];
      for (var i = 0; i < others.length; i++) {
        var rr = others[i].getBoundingClientRect();
        if (rr.left >= stageColRect.right - 2) aside.push(others[i]);
        else below.push(others[i]);
      }
      var belowH = 0;
      if (below.length) {
        var bTop = Infinity, bBot = -Infinity;
        for (var j = 0; j < below.length; j++) {
          var br = below[j].getBoundingClientRect();
          if (br.top < bTop) bTop = br.top;
          if (br.bottom > bBot) bBot = br.bottom;
        }
        belowH = Math.max(0, Math.ceil(bBot - bTop)) + gapRow;
      }
      var stageZoneBottom = limitBottom - belowH;
      fsZoomToFit(aside, rootRect.top, stageZoneBottom, 0.42);
      var stageAvailH = stageZoneBottom - rootRect.top;
      var colW = Math.min(availW, Math.floor(gridCols[0]) || Math.floor(stageColRect.width));
      fsApplyStageWidth(root, stage, fsFitWidth(stage, stageAvailH, colW));
      var guard = 0, overflow = fsContentBottom(items) - limitBottom;
      while (overflow > 1 && guard++ < 4) {
        var sr = stage.getBoundingClientRect();
        if (sr.height < 40) break;
        fsApplyStageWidth(root, stage, Math.max(100, Math.floor(sr.width - overflow * (sr.width / sr.height) - 2)));
        overflow = fsContentBottom(items) - limitBottom;
      }
      fsAllowScrollIfOver(root, limitBottom);
    } else {
      var minStageH = Math.max(110, Math.min(Math.round(availH * 0.4), 260));
      var zoom = 1;
      var zoomOthers = others.slice();
      for (var k = 0; k < 4; k++) {
        var oh = 0;
        for (var m = 0; m < zoomOthers.length; m++) oh += zoomOthers[m].getBoundingClientRect().height;
        var gaps = gapRow * Math.max(0, zoomOthers.length);
        if (availH - oh - gaps >= minStageH || oh <= 0) break;
        var need = Math.max(60, availH - minStageH - gaps);
        var nz = zoom * (need / oh) * 0.99;
        if (nz >= zoom - 0.004) break;
        zoom = Math.max(0.35, nz);
        fsSetZoom(zoomOthers, zoom);
      }
      var oh2 = 0;
      for (var m2 = 0; m2 < zoomOthers.length; m2++) oh2 += zoomOthers[m2].getBoundingClientRect().height;
      var stageBudget2 = availH - oh2 - gapRow * Math.max(0, zoomOthers.length);
      fsApplyStageWidth(root, stage, fsFitWidth(stage, Math.max(80, stageBudget2), availW));
      var guard2 = 0, over2 = fsContentBottom(items) - limitBottom;
      while (over2 > 1 && guard2++ < 5) {
        var sr2 = stage.getBoundingClientRect();
        if (sr2.height < 40) break;
        fsApplyStageWidth(root, stage, Math.max(100, Math.floor(sr2.width - over2 * (sr2.width / sr2.height) - 2)));
        over2 = fsContentBottom(items) - limitBottom;
      }
      fsAllowScrollIfOver(root, limitBottom);
    }
  }
  function fsScheduleFit() {
    if (!document.body.classList.contains('fs-on')) return;
    /* 이미 예약된 맞춤이 있으면 그대로 둔다.
       게임이 애니메이션으로 class 를 계속 바꿔도 타이머가 무한히 미뤄지지 않게. */
    if (fsFitTimer) return;
    var since = Date.now() - fsLastFit;
    var wait = since < 400 ? (400 - since) : 40;
    fsFitTimer = window.setTimeout(fsFit, Math.max(30, wait));
  }
  function fsObserve() {
    fsUnobserve();
    if (!window.MutationObserver) return;
    var root = gameRootEl();
    if (!root) return;
    fsObs = new MutationObserver(function () {
      if (document.body.classList.contains('fs-on')) fsScheduleFit();
    });
    fsObs.observe(root, { attributes: true, attributeFilter: ['class', 'hidden'], subtree: true, childList: true });
  }
  function fsUnobserve() {
    if (fsObs) { try { fsObs.disconnect(); } catch (e) {} }
    fsObs = null;
  }
  function fsSyncMode() {
    var view = $('game-view');
    var on = !!view && (fsElement() === view || document.body.classList.contains('game-zoomed')) &&
             !!currentId && currentId !== 'home';
    var has = document.body.classList.contains('fs-on');
    if (on === has) { if (on) fsScheduleFit(); return; }
    document.body.classList.toggle('fs-on', on);
    fsResetTouched();
    placeGuide();
    if (on) {
      fsObserve();
      fsScheduleFit();
      window.setTimeout(function () { if (document.body.classList.contains('fs-on')) fsScheduleFit(); }, 260);
      window.setTimeout(function () { if (document.body.classList.contains('fs-on')) fsScheduleFit(); }, 700);
    } else {
      fsUnobserve();
    }
  }
  var fsSeq = 0;               // 늦게 도착한 전체화면 요청/타이머를 무효화하는 토큰
  function toggleZoomClass() {
    // 켜는 동작만 담당한다(이미 켜져 있어도 유지)
    document.body.classList.add('game-zoomed');
    updateFsBtn();
  }
  function fsElement() {
    return document.fullscreenElement || document.webkitFullscreenElement ||
      document.mozFullScreenElement || document.msFullscreenElement || null;
  }
  function requestFs(el) {
    var fn = el.requestFullscreen || el.webkitRequestFullscreen || el.webkitRequestFullScreen ||
      el.mozRequestFullScreen || el.msRequestFullscreen;
    if (!fn) return null;
    try { return fn.call(el); } catch (e) { return null; }
  }
  function exitFs() {
    var fn = document.exitFullscreen || document.webkitExitFullscreen ||
      document.mozCancelFullScreen || document.msExitFullscreen;
    if (!fn) return;
    try {
      var p = fn.call(document);
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }
  function toggleFullscreen() {
    var view = $('game-view');
    if (!view) return;
    if (fsElement()) {
      fsSeq++;
      exitFs();
      // 네이티브 전체화면과 줌 모드가 겹쳐 있었더라도 한 번에 원래 크기로
      document.body.classList.remove('game-zoomed');
      // 네이티브 전체화면이 실제로 풀리지 않는 환경 대비
      window.setTimeout(function () { if (!fsElement()) updateFsBtn(); }, 120);
      return;
    }
    if (document.body.classList.contains('game-zoomed')) {
      fsSeq++;                 // 진행 중인 전체화면 요청·폴백 타이머 무효화
      document.body.classList.remove('game-zoomed');
      updateFsBtn();
      return;
    }
    var seq = ++fsSeq;
    // 어떤 이유로 Fullscreen API가 없거나 조용히 실패해도 반드시 '큰 화면'이 되도록
    var p = requestFs(view);
    if (!p || typeof p.then !== 'function') {
      // 프로미스를 돌려주지 않는(=성공/실패를 알 수 없는) 구현: 바로 줌 모드로
      if (seq !== fsSeq) return;
      if (!fsElement()) toggleZoomClass();
      else updateFsBtn();
      return;
    }
    p.then(function () {
      if (seq !== fsSeq) return;
      if (document.body.classList.contains('game-zoomed')) document.body.classList.remove('game-zoomed');
      updateFsBtn();
    }, function () {
      if (seq !== fsSeq) return;
      if (!fsElement()) toggleZoomClass();
    });
    // 프로미스가 영원히 pending이거나 조용히 무시되는 환경: 700ms 뒤에도 전체화면이 아니면 줌 모드로
    window.setTimeout(function () {
      if (seq !== fsSeq) return;
      if (!fsElement() && !document.body.classList.contains('game-zoomed') && currentId && currentId !== 'home') {
        toggleZoomClass();
      }
    }, 700);
  }
  function exitZoom() {
    fsSeq++;
    document.body.classList.remove('game-zoomed');
    if (fsElement()) exitFs();
    updateFsBtn();
  }

  function showHome(scrollTo) {
    resetPause();
    var home = $('home-view');
    var game = $('game-view');
    document.body.classList.remove('in-game');
    if (home) home.hidden = false;
    if (game) game.hidden = true;
    document.title = '동구 아케이드 — 무료 미니게임 33종';
    renderHome();
    if (scrollTo) {
      var target = $(scrollTo);
      if (target) {
        window.requestAnimationFrame(function () {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      }
    } else {
      window.scrollTo(0, 0);
    }
  }

  // 모든 게임 공통: 핵심 HUD를 게임 화면 바로 위 상단 바 하나로 모은다.
  // (각 게임의 .hud를 .game-head 밖으로 꺼내고, 화면 구석의 보조 HUD도 같은 바에 합침)
  function enhanceHudLayout(scope) {
    if (!scope) return;
    var shell = scope.querySelector('.game-shell');
    if (!shell) return;
    var hud = shell.querySelector('.hud');
    if (!hud) return;
    hud.classList.add('game-hudbar');
    var head = shell.querySelector('.game-head');
    if (hud.parentNode !== shell) {
      shell.insertBefore(hud, head ? head.nextSibling : shell.firstChild);
    }
    // 화면 위에 겹쳐 있던 속도·시간 등 보조 HUD도 상단 HUD 바 안으로 이동
    var extras = scope.querySelectorAll('.rc-hudmini, .cw-hudmini');
    for (var i = 0; i < extras.length; i++) {
      var ex = extras[i];
      hud.appendChild(ex);
      ex.classList.add('hud-extra');
      // 왕좌 러너의 미니 HUD는 상단 HUD의 스테이지·거리와 중복 → 값 갱신은 유지하고 숨김
      if (ex.classList.contains('cw-hudmini')) ex.classList.add('hide-extra');
    }
  }

  function showGame(id) {
    var def = registry.get(id);
    if (!def) { showHome(); return; }
    gaEvent('select_game', { game_id: id, game_title: def.title });
    document.body.classList.add('in-game');
    var home = $('home-view');
    var gameView = $('game-view');
    var mountEl = $('game-mount');
    var guideEl = $('game-guide');
    if (home) home.hidden = true;
    if (gameView) gameView.hidden = false;
    if (guideEl) {
      // 2026-12-19: 긴 '게임 방법' 박스를 없애고 한 줄 조작 키 안내만 남긴다.
      guideEl.className = 'game-guide one-line';
      guideEl.innerHTML = def.controls ? '<span class="guide-line">🎮 ' + def.controls + '</span>' : '';
    }
    var mqEl = $('mame-title');
    if (mqEl) mqEl.textContent = def.emoji + ' ' + def.title;
    document.title = def.title + ' · 동구 아케이드';
    window.scrollTo(0, 0);
    if (mountEl) {
      try {
        currentGame = def.mount(mountEl) || null;
        enhanceHudLayout(mountEl);
      } catch (e) {
        if (window.console) console.error(e);
        mountEl.innerHTML = '<div class="doc"><h1>게임을 불러오지 못했어요</h1><p>페이지를 새로고침해 주세요.</p></div>';
      }
    }
    placeGuide();
    updateFsBtn();
    /* 저장된 진행이 있으면 타이틀 없이 바로 시작하는 게임에 "이어하기 / 처음부터" 안내를 띄운다 */
    var sh = currentSaveHooks();
    if (sh && sh.wantsEntryPrompt) {
      var savedState = null;
      try { savedState = sh.wantsEntryPrompt() ? sh.saved() : null; } catch (e2) { savedState = null; }
      if (savedState) showResumeModal(def, sh, savedState);
    }
  }

  function route() {
    var hash = location.hash || '';
    var id = 'home';
    if (hash.indexOf('#/') === 0) {
      id = hash.slice(2).replace(/\/+$/, '');
      if (!id) id = 'home';
    }
    // 옛/별칭 주소(#/ninja)도 동구 닌자 액션(#/action)으로 연결
    if (id === 'ninja') id = 'action';
    if (!registry.has(id)) id = 'home';

    if (id === currentId) return;

    /* 진행 중인 게임에서 나가려 하면(홈·다른 게임·뒤로가기) 먼저 저장할지 묻는다 */
    if (!leaveBypass && currentId && currentId !== 'home' && currentGame && currentGame.save) {
      var hasProg = false;
      try { hasProg = !!currentGame.save.hasProgress(); } catch (e) { hasProg = false; }
      if (hasProg) {
        var targetHash = (id === 'home') ? '#/' : ('#/' + id);
        saveModal.hashRevertOk = true;
        try { history.replaceState(null, '', '#/' + currentId); } catch (e2) { saveModal.hashRevertOk = false; }
        if (saveModal.hashRevertOk && location.hash !== '#/' + currentId) {
          /* replaceState가 조용히 무시된 경우: 현재 주소를 유지 */
          saveModal.hashRevertOk = false;
        }
        showExitModal(id, targetHash);
        return;
      }
    }
    leaveBypass = false;

    exitZoom();
    teardown();
    currentId = id;

    if (id === 'home') {
      var scrollTo = pendingScroll;
      pendingScroll = null;
      showHome(scrollTo);
    } else {
      pendingScroll = null;
      showGame(id);
    }
  }

  function init() {
    // 상단 내비게이션의 부드러운 스크롤 링크
    document.querySelectorAll('[data-scroll]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        var target = a.getAttribute('data-scroll');
        if (currentId !== 'home') {
          pendingScroll = target;
          if (location.hash === '#/' || location.hash === '') {
            route();
          } else {
            location.hash = '#/';
          }
        } else {
          var el = $(target);
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    });

    // 장르 필터 탭 클릭
    var tabsEl = $('genre-tabs');
    if (tabsEl) {
      tabsEl.addEventListener('click', function (e) {
        var btn = e.target && e.target.closest ? e.target.closest('.genre-tab') : null;
        if (!btn || !tabsEl.contains(btn)) return;
        selectGenre(btn.getAttribute('data-genre'));
      });
    }

    var fsBtn = $('btn-fullscreen');
    if (fsBtn) fsBtn.addEventListener('click', function () { toggleFullscreen(); fsBtn.blur(); });
    var onFsChange = function () {
      // 네이티브 전체화면이 실제로 켜지면 줌 폴백 클래스는 정리(중복 상태 방지)
      if (fsElement()) document.body.classList.remove('game-zoomed');
      updateFsBtn();
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    document.addEventListener('msfullscreenchange', onFsChange);
    /* 전체화면(큰 화면) 중 창 크기·방향이 바뀌면 게임판·패널을 다시 맞춘다 */
    window.addEventListener('resize', function () {
      if (document.body.classList.contains('fs-on')) fsScheduleFit();
    });
    window.addEventListener('orientationchange', function () {
      if (document.body.classList.contains('fs-on')) {
        fsScheduleFit();
        window.setTimeout(function () { if (document.body.classList.contains('fs-on')) fsScheduleFit(); }, 220);
      }
    });
    if (window.matchMedia) {
      wideQuery = window.matchMedia('(min-width: 860px)');
      if (wideQuery.addEventListener) wideQuery.addEventListener('change', placeGuide);
      else if (wideQuery.addListener) wideQuery.addListener(placeGuide);
    }
    // Esc: 게임 중에는 일시정지/재개 (전 게임 공통, 캡처 단계에서 먼저 처리)
    window.addEventListener('keydown', function (e) {
      /* 저장/이어하기 모달이 떠 있으면: Esc = 계속하기(닫기), 다른 게임 키 입력은 막는다 */
      if (saveModal.open) {
        if (e.key === 'Escape' && saveModal.kind === 'exit') {
          e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation();
          doStayInGame();
        } else if (pauseState.on) {
          e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation();
        }
        return;
      }
      if (e.key !== 'Escape') {
        if (pauseState.on) { e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation(); }
        return;
      }
      if (!currentId || currentId === 'home') return;
      if (pauseState.on) {
        e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation();
        resumeGame();
        return;
      }
      // 게임이 Esc를 먼저 쓰는 상황(타워 선택 해제 등)에는 게임에 양보
      var busy = false;
      if (typeof Arcade.escGuard === 'function') {
        try { busy = !!Arcade.escGuard(); } catch (err) { busy = false; }
      }
      if (busy) return;
      // 큰 화면이면 전체화면/줌에서 빠져나오고 일시정지
      if (document.fullscreenElement || document.body.classList.contains('game-zoomed')) {
        exitZoom();
      }
      e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      pauseGame();
    }, true);
    window.addEventListener('keyup', function (e) {
      if (pauseState.on && e.key !== 'Escape') { e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation(); }
    }, true);

    window.addEventListener('hashchange', route);
    route();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
