/* 동구 아케이드 — 공용 앱 (라우터 · 기록 저장 · 홈 렌더링) */
(function () {
  'use strict';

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

  var registry = new Map();
  var currentId = null;
  var currentGame = null;
  var pendingScroll = null;

  var Arcade = window.Arcade = {
    storage: storage,
    fmtTime: fmtTime,
    fmtNumber: fmtNumber,
    register: function (def) {
      if (def && def.id) registry.set(def.id, def);
    },
    games: registry
  };

  function $(id) { return document.getElementById(id); }

  function renderHome() {
    var grid = $('game-grid');
    if (!grid) return;
    grid.innerHTML = '';
    registry.forEach(function (g) {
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

      card.innerHTML =
        '<div class="game-thumb theme-' + g.theme + '">' +
          '<span class="th-emoji" aria-hidden="true">' + g.emoji + '</span>' +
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

      grid.appendChild(card);
    });
  }

  function teardown() {
    if (currentGame && typeof currentGame.destroy === 'function') {
      try { currentGame.destroy(); } catch (e) { if (window.console) console.error(e); }
    }
    currentGame = null;
    var mountEl = $('game-mount');
    var guideEl = $('game-guide');
    if (mountEl) mountEl.innerHTML = '';
    if (guideEl) guideEl.innerHTML = '';
  }

  function showHome(scrollTo) {
    var home = $('home-view');
    var game = $('game-view');
    if (home) home.hidden = false;
    if (game) game.hidden = true;
    document.title = '동구 아케이드 — 무료 미니게임';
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

  function showGame(id) {
    var def = registry.get(id);
    if (!def) { showHome(); return; }
    var home = $('home-view');
    var gameView = $('game-view');
    var mountEl = $('game-mount');
    var guideEl = $('game-guide');
    if (home) home.hidden = true;
    if (gameView) gameView.hidden = false;
    if (guideEl) guideEl.innerHTML = def.guide || '';
    document.title = def.title + ' · 동구 아케이드';
    window.scrollTo(0, 0);
    if (mountEl) {
      try {
        currentGame = def.mount(mountEl) || null;
      } catch (e) {
        if (window.console) console.error(e);
        mountEl.innerHTML = '<div class="doc"><h1>게임을 불러오지 못했어요</h1><p>페이지를 새로고침해 주세요.</p></div>';
      }
    }
  }

  function route() {
    var hash = location.hash || '';
    var id = 'home';
    if (hash.indexOf('#/') === 0) {
      id = hash.slice(2).replace(/\/+$/, '');
      if (!id) id = 'home';
    }
    if (!registry.has(id)) id = 'home';

    if (id === currentId) return;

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

    window.addEventListener('hashchange', route);
    route();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
