/* Home screen: match list, new match, backup */
(function () {
  'use strict';
  const VB = window.VB;
  const { h, icon } = VB.ui;
  const t = (key, p) => VB.t(key, p);

  VB.views.home = {
    render() {
      const st = VB.store.state;
      const page = h('div', { class: 'page home' });

      if (VB.isDemo) {
        page.append(h('div', { class: 'banner' },
          h('span', null, t('home.demoBanner')),
          h('button', { class: 'btn btn-soft btn-sm', onclick: resetDemo }, t('common.reset'))));
      }
      if (shouldShowInstallHint()) page.append(installHint());

      page.append(h('button', {
        class: 'btn btn-primary btn-block btn-lg',
        onclick: () => {
          const m = VB.createMatch();
          VB.go(`#/match/${m.id}/players`);
        },
      }, icon('plus'), t('home.newMatch')));

      page.append(h('div', { class: 'section-title' }, t('home.matches', { n: st.matches.length })));
      if (!st.matches.length) {
        page.append(h('div', { class: 'card empty' },
          h('div', { class: 'empty-ico' }, icon('ball')),
          h('div', { class: 'empty-title' }, t('home.emptyTitle')),
          h('div', { class: 'muted' }, t('home.emptyText'))));
      } else {
        st.matches.forEach((m) => page.append(matchCard(m)));
      }

      page.append(h('div', { class: 'section-title' }, t('home.data')));
      page.append(h('div', { class: 'card' },
        h('p', { class: 'muted small', style: { marginTop: 0 } }, t('home.dataText')),
        h('div', { class: 'btn-row' },
          h('button', { class: 'btn btn-soft', onclick: exportData }, icon('download'), t('home.export')),
          h('button', { class: 'btn btn-soft', onclick: importData }, icon('upload'), t('home.import')))));
      return page;
    },
  };

  function matchCard(m) {
    const status = VB.matchStatus(m);
    const won = VB.setsWon(m);
    const title = `${m.teamName} vs ${m.opponentName}`;
    const chips = m.sets.map((s) => {
      const sc = VB.score(s);
      const cls = !s.finished ? 'live' : sc.us > sc.them ? 'win' : sc.them > sc.us ? 'loss' : '';
      return h('span', { class: 'set-chip ' + cls }, `${sc.us}-${sc.them}`);
    });
    return h('div', { class: 'card match-card', role: 'button', onclick: () => VB.openMatch(m) },
      h('div', { class: 'mc-top' },
        h('div', { class: 'mc-title' }, title),
        h('span', { class: 'badge badge-' + status.tone }, status.label)),
      h('div', { class: 'mc-meta' }, `${VB.formatDate(m.createdAt)} · ${t('home.players', { n: m.players.length })}`),
      h('div', { class: 'mc-bottom' },
        h('div', { class: 'mc-sets' }, h('strong', null, `${won.us} – ${won.them}`), chips),
        h('button', {
          class: 'icon-btn danger',
          'aria-label': t('match.delete'),
          onclick: async (e) => {
            e.stopPropagation();
            const ok = await VB.ui.confirm(t('match.deleteTitle'), t('match.deleteText', { match: title }), t('common.delete'), true);
            if (ok) { VB.deleteMatch(m.id); VB.render(); }
          },
        }, icon('trash'))));
  }

  // ---------------------------------------------------------------- iPhone install hint
  function shouldShowInstallHint() {
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
    const standalone = navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
    return ios && !standalone && !VB.params.has('preview');
  }

  function installHint() {
    const [beforeIcon, afterIcon] = t('home.installStep1').split('{icon}');
    return h('div', { class: 'card install' },
      h('div', { class: 'install-title' }, icon('download'), t('home.installTitle')),
      h('ol', { class: 'install-steps' },
        h('li', null, beforeIcon, icon('share', 'inline'), afterIcon),
        h('li', null, t('home.installStep2')),
        h('li', null, t('home.installStep3'))));
  }

  // ---------------------------------------------------------------- Demo
  async function resetDemo() {
    const ok = await VB.ui.confirm(t('home.resetDemoTitle'), t('home.resetDemoText'), t('common.reset'));
    if (!ok) return;
    VB.store.reset();
    if (VB.seedDemo) VB.seedDemo();
    VB.render();
  }

  // ---------------------------------------------------------------- Export / import
  async function exportData() {
    const json = JSON.stringify(VB.store.state, null, 1);
    const name = `vbstats-${new Date().toISOString().slice(0, 10)}.json`;
    try {
      const file = new File([json], name, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: t('home.backupTitle') });
        return;
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return;
    }
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = h('a', { href: url, download: name });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  function importData() {
    const input = h('input', { type: 'file', accept: 'application/json,.json' });
    input.addEventListener('change', async () => {
      const f = input.files && input.files[0];
      if (!f) return;
      try {
        const data = JSON.parse(await f.text());
        if (!data || !Array.isArray(data.matches)) throw new Error('format');
        VB.migrateState(data); // backups made with an older version
        const st = VB.store.state;
        const known = new Set(st.matches.map((m) => m.id));
        const added = data.matches.filter((m) => !known.has(m.id));
        st.matches.push(...added);
        st.matches.sort((a, b) => b.createdAt - a.createdAt);
        (data.roster || []).forEach((r) => { if (!st.roster.some((x) => x.id === r.id)) st.roster.push(r); });
        VB.store.save();
        VB.render();
        VB.ui.toast(t('home.imported', { n: added.length }));
      } catch (e) {
        VB.ui.toast(t('home.invalidFile'));
      }
    });
    input.click();
  }
})();
