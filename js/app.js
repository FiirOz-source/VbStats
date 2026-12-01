/* App shell: navigation, top bar, tabs, settings, startup */
(function () {
  'use strict';
  const VB = window.VB;
  const { h, icon } = VB.ui;
  const t = (key, p) => VB.t(key, p);

  const TABS = [
    { key: 'players', icon: 'users' },
    { key: 'lineup', icon: 'court' },
    { key: 'live', icon: 'score' },
    { key: 'stats', icon: 'chart' },
  ];

  // ---------------------------------------------------------------- Navigation (#/match/<id>/<tab>)
  function parseHash() {
    const parts = location.hash.replace(/^#\/?/, '').split('/');
    if (parts[0] === 'match' && parts[1]) {
      const tab = TABS.some((x) => x.key === parts[2]) ? parts[2] : 'live';
      return { name: 'match', matchId: parts[1], tab };
    }
    return { name: 'home' };
  }

  VB.route = { name: 'home' };
  let lastRouteKey = '';

  VB.go = function (hash) {
    if (location.hash === hash) {
      VB.route = parseHash();
      VB.render();
    } else {
      location.hash = hash;
    }
  };

  VB.defaultTab = (m) => (m.finished ? 'stats' : VB.activeSet(m) ? 'live' : m.sets.length ? 'lineup' : 'players');
  VB.openMatch = (m) => VB.go(`#/match/${m.id}/${VB.defaultTab(m)}`);
  VB.currentMatch = () => (VB.route.name === 'match' ? VB.getMatch(VB.route.matchId) : null);

  // ---------------------------------------------------------------- Rendering
  VB.render = function () {
    const r = VB.route;
    const app = document.getElementById('app');
    const topbar = document.getElementById('topbar');
    const view = document.getElementById('view');
    const tabbar = document.getElementById('tabbar');
    const routeKey = `${r.name}/${r.matchId || ''}/${r.tab || ''}`;
    const scroll = routeKey === lastRouteKey ? app.scrollTop : 0; // #app scrolls, under the glass bars
    lastRouteKey = routeKey;

    if (r.name === 'match') {
      const m = VB.getMatch(r.matchId);
      if (!m) {
        VB.route = { name: 'home' };
        history.replaceState(null, '', '#/');
        VB.render();
        return;
      }
      topbar.replaceChildren(...matchTopbar(m));
      view.replaceChildren(VB.views[r.tab].render(m));
      tabbar.replaceChildren(...TABS.map((tab) => h('button', {
        class: 'tab' + (tab.key === r.tab ? ' active' : ''),
        'data-tab': tab.key,
        onclick: () => VB.go(`#/match/${m.id}/${tab.key}`),
      }, icon(tab.icon), h('span', null, t('tabs.' + tab.key)))));
      app.classList.remove('no-tabs');
    } else {
      topbar.replaceChildren(
        h('div', { class: 'tb-title large' },
          h('h1', null, 'VB Stats'),
          h('div', { class: 'tb-sub' }, t('app.subtitle'))),
        h('button', { class: 'icon-btn', id: 'settings-btn', 'aria-label': t('settings.title'), onclick: VB.openSettings }, icon('settings')));
      view.replaceChildren(VB.views.home.render());
      tabbar.replaceChildren();
      app.classList.add('no-tabs');
    }
    view.dataset.view = r.name === 'match' ? r.tab : 'home';
    app.scrollTop = scroll;
    updateScrolled();
  };

  function updateScrolled() {
    const app = document.getElementById('app');
    app.classList.toggle('scrolled', app.scrollTop > 2);
  }

  VB.renderTopbar = function () {
    const m = VB.currentMatch();
    if (m) document.getElementById('topbar').replaceChildren(...matchTopbar(m));
  };

  function matchTopbar(m) {
    const act = VB.activeSet(m);
    const sw = VB.setsWon(m);
    let sub;
    if (m.finished) sub = t('topbar.finished', sw);
    else if (act) sub = t('topbar.inProgress', { n: act.number, us: sw.us, them: sw.them });
    else if (m.sets.length) sub = t('topbar.beforeSet', { n: m.sets.length + 1, us: sw.us, them: sw.them });
    else sub = t('topbar.setup');
    return [
      h('button', { class: 'icon-btn', 'aria-label': t('app.back'), onclick: () => VB.go('#/') }, icon('back')),
      h('div', { class: 'tb-title' }, h('h1', null, `${m.teamName} vs ${m.opponentName}`), h('div', { class: 'tb-sub' }, sub)),
      h('button', { class: 'icon-btn', 'aria-label': t('app.matchMenu'), onclick: () => VB.matchMenu(m) }, icon('more')),
    ];
  }

  // ---------------------------------------------------------------- Settings
  VB.openSettings = function () {
    VB.ui.sheet((close, api) => {
      const build = () => h('div', { class: 'settings' },
        VB.ui.sheetHead(t('settings.title'), null, close),
        h('div', { class: 'field' },
          h('span', { class: 'field-label' }, t('settings.language')),
          VB.ui.segmented(VB.LANGUAGES.map((l) => [l.code, l.name]), VB.i18n.lang, (lang) => {
            VB.i18n.setLang(lang);
            VB.render();
            api.setContent(build());
          }, 'seg-lang')));
      return build();
    });
  };

  // ---------------------------------------------------------------- Startup
  function applyEnv() {
    const p = VB.params;
    const root = document.documentElement;
    const theme = p.get('theme');
    if (theme === 'dark' || theme === 'light') root.dataset.theme = theme;
    const preview = p.get('preview');
    if (preview) root.classList.add('sim-' + preview);
    if (navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches)) root.classList.add('standalone');
  }

  function registerServiceWorker() {
    const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
    if (!('serviceWorker' in navigator) || location.protocol !== 'https:' || local) return;
    navigator.serviceWorker.register('sw.js').catch((e) => console.warn('Service worker', e));
  }

  VB.init = function () {
    applyEnv();
    VB.store.load();
    if (VB.isDemo && !VB.store.state.matches.length && VB.seedDemo) VB.seedDemo();
    VB.route = parseHash();
    document.getElementById('app').addEventListener('scroll', updateScrolled, { passive: true });
    window.addEventListener('hashchange', () => {
      VB.ui.closeSheets();
      VB.route = parseHash();
      VB.render();
    });
    VB.render();
    registerServiceWorker();
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  };

  if (!window.VB_NO_AUTOSTART) VB.init();
})();
