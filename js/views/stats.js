/* Stats tab: tables per category, per set or for the whole match */
(function () {
  'use strict';
  const VB = window.VB;
  const { h, icon } = VB.ui;
  const t = (key, p) => VB.t(key, p);

  const pct = (v) => (v == null ? '–' : Math.round(v * 100) + '%');
  const signed = (v) => (v > 0 ? '+' + v : String(v));
  const dec = (v) => (v == null ? '–' : v.toLocaleString(VB.i18n.lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

  const TABS = [
    {
      key: 'sum',
      cols: [
        { key: 'pts', v: (r) => r.d.points },
        { key: 'lost', v: (r) => r.d.lost },
        { key: 'pm', v: (r) => r.d.plusMinus, fmt: signed, good: (v) => v > 0, bad: (v) => v < 0 },
        { key: 'kill', v: (r) => r.d.killPct, fmt: pct, good: (v) => v >= 0.45, bad: (v) => v < 0.3 },
        { key: 'rec', v: (r) => r.d.recPos, fmt: pct, good: (v) => v >= 0.6, bad: (v) => v < 0.4 },
        { key: 'srv', v: (r) => r.d.srvPct, fmt: pct, good: (v) => v >= 0.9, bad: (v) => v < 0.75 },
        { key: 'act', v: (r) => r.d.actions },
      ],
    },
    {
      key: 'srv',
      cols: [
        { key: 'tot', v: (r) => r.d.srvTot },
        { key: 'ace', v: (r) => r.c.srv.ace },
        { key: 'in', v: (r) => r.c.srv.in },
        { key: 'err', v: (r) => r.c.srv.err },
        { key: 'pct', v: (r) => r.d.srvPct, fmt: pct, good: (v) => v >= 0.9, bad: (v) => v < 0.75 },
        { key: 'acePct', v: (r) => r.d.acePct, fmt: pct },
      ],
    },
    {
      key: 'rec',
      cols: [
        { key: 'tot', v: (r) => r.d.recTot },
        { key: 'r3', v: (r) => r.c.rec.r3 },
        { key: 'r2', v: (r) => r.c.rec.r2 },
        { key: 'r1', v: (r) => r.c.rec.r1 },
        { key: 'r0', v: (r) => r.c.rec.r0 },
        { key: 'pos', v: (r) => r.d.recPos, fmt: pct, good: (v) => v >= 0.6, bad: (v) => v < 0.4 },
        { key: 'perf', v: (r) => r.d.recPerf, fmt: pct },
        { key: 'avg', v: (r) => r.d.recAvg, fmt: dec, good: (v) => v >= 2, bad: (v) => v < 1.5 },
      ],
    },
    {
      key: 'att',
      cols: [
        { key: 'tot', v: (r) => r.d.attTot },
        { key: 'kill', v: (r) => r.c.att.kill },
        { key: 'in', v: (r) => r.c.att.in },
        { key: 'blk', v: (r) => r.c.att.blk },
        { key: 'err', v: (r) => r.c.att.err },
        { key: 'kp', v: (r) => r.d.killPct, fmt: pct, good: (v) => v >= 0.45, bad: (v) => v < 0.3 },
        { key: 'eff', v: (r) => r.d.attEff, fmt: pct, good: (v) => v >= 0.25, bad: (v) => v < 0 },
      ],
    },
    {
      key: 'set',
      cols: [
        { key: 'tot', v: (r) => r.d.setTot },
        { key: 'ast', v: (r) => r.c.set.assist },
        { key: 'good', v: (r) => r.c.set.good },
        { key: 'bad', v: (r) => r.c.set.bad },
        { key: 'err', v: (r) => r.c.set.err },
        { key: 'pct', v: (r) => r.d.setPct, fmt: pct, good: (v) => v >= 0.85, bad: (v) => v < 0.7 },
      ],
    },
    {
      key: 'def',
      cols: [
        { key: 'bpt', v: (r) => r.c.blk.pt },
        { key: 'btc', v: (r) => r.c.blk.touch },
        { key: 'ber', v: (r) => r.c.blk.err },
        { key: 'dok', v: (r) => r.c.def.ok },
        { key: 'der', v: (r) => r.c.def.err },
        { key: 'dp', v: (r) => r.d.defPct, fmt: pct, good: (v) => v >= 0.6, bad: (v) => v < 0.4 },
        { key: 'oth', v: (r) => r.c.oth.err },
      ],
    },
  ];
  const tabText = (tab, path) => t(`stats.tabs.${tab.key}.${path}`);

  // View state
  const ui = { matchId: null, scope: 'all', tab: 'sum', sort: {} };

  VB.views.stats = {
    render(m) {
      if (ui.matchId !== m.id) { ui.matchId = m.id; ui.scope = 'all'; }
      if (ui.scope !== 'all' && !m.sets[ui.scope]) ui.scope = 'all';
      const page = h('div', { class: 'page stats' });

      if (!m.sets.length) {
        page.append(h('div', { class: 'card empty' },
          h('div', { class: 'empty-ico' }, icon('chart')),
          h('div', { class: 'empty-title' }, t('stats.emptyTitle')),
          h('div', { class: 'muted' }, t('stats.emptyText'))));
        return page;
      }

      // Scope: whole match or a single set
      const scopes = [['all', t('stats.match')]].concat(m.sets.map((s, i) => [i, t('stats.set', { n: s.number })]));
      page.append(VB.ui.segmented(scopes, ui.scope, (v) => { ui.scope = v; VB.render(); }, 'seg-scope'));

      // Category tabs
      page.append(h('div', { class: 'chips' }, TABS.map((tab) => h('button', {
        class: 'chip' + (tab.key === ui.tab ? ' active' : ''),
        'data-tab': tab.key,
        onclick: () => { ui.tab = tab.key; VB.render(); },
      }, tabText(tab, 'label')))));

      const data = VB.computeStats(m, ui.scope === 'all' ? null : ui.scope);
      const tab = TABS.find((x) => x.key === ui.tab) || TABS[0];
      if (tab.key === 'sum') page.append(...[ratingsCard(data), teamSummary(data)].filter(Boolean));
      page.append(table(tab, data));
      page.append(h('p', { class: 'muted small note' }, tabText(tab, 'legend'), ' ', t('stats.sortHint')));

      page.append(h('button', { class: 'btn btn-soft btn-block', onclick: () => share(m) }, icon('share'), t('stats.share')));
      return page;
    },
  };

  const ratingTier = (v) => (v >= 70 ? 'great' : v >= 55 ? 'good' : v >= 45 ? 'ok' : v >= 30 ? 'meh' : 'bad');
  const byRating = (a, b) => b.d.rating - a.d.rating || a.name.localeCompare(b.name);

  function ratingsCard(data) {
    const rows = data.rows.filter((r) => r.d.actions > 0).sort(byRating);
    if (!rows.length) return null;
    const best = rows[0].d.rating;
    return h('div', { class: 'card ratings' },
      h('div', { class: 'ratings-head' }, t('stats.ratings')),
      rows.map((r) => h('div', { class: 'rating-row rt-' + ratingTier(r.d.rating), 'data-pid': r.id },
        h('span', { class: 'rating-name' },
          h('span', null, r.name),
          rows.length > 1 && r.d.rating === best ? h('span', { class: 'mvp' }, 'MVP') : null),
        h('span', { class: 'rating-bar' }, h('span', { style: { width: r.d.rating + '%' } })),
        h('span', { class: 'rating-val' }, String(r.d.rating)))),
      h('p', { class: 'muted small ratings-note' }, t('stats.ratingsNote')));
  }

  function teamSummary(data) {
    const team = data.team;
    const won = team.usActions + team.usOppErrors;
    const lost = team.themOurErrors + team.themOppPlay;
    const bar = (a, b, ca, cb) => h('div', { class: 'split-bar' },
      h('span', { class: ca, style: { flex: String(a || 0.0001) } }),
      h('span', { class: cb, style: { flex: String(b || 0.0001) } }));
    return h('div', { class: 'summary' },
      h('div', { class: 'card sum-card' },
        h('div', { class: 'sum-head' }, h('span', null, t('stats.pointsWon')), h('strong', { class: 'c-us' }, String(won))),
        bar(team.usActions, team.usOppErrors, 'b-us', 'b-us-soft'),
        h('div', { class: 'sum-line' }, h('span', null, h('i', { class: 'dot us' }), t('stats.ourPlays')), h('b', null, String(team.usActions))),
        h('div', { class: 'sum-line' }, h('span', null, h('i', { class: 'dot us-soft' }), t('stats.oppErrors')), h('b', null, String(team.usOppErrors)))),
      h('div', { class: 'card sum-card' },
        h('div', { class: 'sum-head' }, h('span', null, t('stats.pointsLost')), h('strong', { class: 'c-them' }, String(lost))),
        bar(team.themOurErrors, team.themOppPlay, 'b-them', 'b-them-soft'),
        h('div', { class: 'sum-line' }, h('span', null, h('i', { class: 'dot them' }), t('stats.ourErrors')), h('b', null, String(team.themOurErrors))),
        h('div', { class: 'sum-line' }, h('span', null, h('i', { class: 'dot them-soft' }), t('stats.oppPoints')), h('b', null, String(team.themOppPlay)))));
  }

  function table(tab, data) {
    const sort = ui.sort[tab.key] || { col: tab.cols[0].key, dir: -1 };
    const col = tab.cols.find((c) => c.key === sort.col) || tab.cols[0];
    const rows = data.rows.filter((r) => r.d.actions > 0);
    rows.sort((a, b) => {
      const va = col.v(a), vb = col.v(b);
      if (va == null && vb == null) return a.name.localeCompare(b.name);
      if (va == null) return 1;
      if (vb == null) return -1;
      return (va - vb) * sort.dir || a.name.localeCompare(b.name);
    });

    const cell = (c, r) => {
      const v = c.v(r);
      const cls = v == null ? '' : c.good && c.good(v) ? 'v-good' : c.bad && c.bad(v) ? 'v-bad' : '';
      return h('td', { class: cls }, c.fmt ? c.fmt(v) : String(v));
    };

    const thead = h('thead', null, h('tr', null,
      h('th', null, t('stats.player')),
      tab.cols.map((c) => h('th', {
        class: c.key === col.key ? 'sorted' : '',
        'data-col': c.key,
        onclick: () => {
          ui.sort[tab.key] = { col: c.key, dir: c.key === col.key ? -sort.dir : -1 };
          VB.render();
        },
      }, tabText(tab, 'cols.' + c.key), c.key === col.key ? (sort.dir < 0 ? ' ↓' : ' ↑') : ''))));

    const tbody = h('tbody', null,
      rows.length ? rows.map((r) => h('tr', null, h('td', null, r.name), tab.cols.map((c) => cell(c, r))))
        : h('tr', null, h('td', { colspan: String(tab.cols.length + 1), class: 'muted center' }, t('stats.noActions'))),
      rows.length ? h('tr', { class: 'total' }, h('td', null, data.total.name), tab.cols.map((c) => cell(c, data.total))) : null);

    return h('div', { class: 'table-wrap' }, h('table', { class: 'stats-table' }, thead, tbody));
  }

  // ---------------------------------------------------------------- Plain-text summary
  function share(m) {
    const sw = VB.setsWon(m);
    const scores = m.sets.map((s) => { const x = VB.score(s); return `${x.us}-${x.them}`; }).join(', ');
    const data = VB.computeStats(m, null);
    const lines = [
      `🏐 ${m.teamName} vs ${m.opponentName} (${VB.formatDate(m.createdAt)})`,
      t('share.sets', { won: `${sw.us}-${sw.them}`, scores }),
      '',
    ];
    data.rows.filter((r) => r.d.actions > 0).sort(byRating).forEach((r) => {
      const d = r.d, c = r.c;
      const parts = [t('share.points', { pts: d.points, lost: d.lost, pm: signed(d.plusMinus) })];
      if (d.attTot) parts.push(t('share.attack', { kills: c.att.kill, total: d.attTot, pct: pct(d.killPct) }));
      if (d.recTot) parts.push(t('share.reception', { pct: pct(d.recPos) }));
      if (d.srvTot) parts.push(t('share.serve', { aces: c.srv.ace, n: c.srv.err }));
      if (c.set.assist) parts.push(t('share.assists', { n: c.set.assist }));
      lines.push(t('share.player', { name: r.name, rating: d.rating, parts: parts.join(' | ') }));
    });
    const team = data.team;
    lines.push('', t('share.won', { n: team.usActions + team.usOppErrors, opp: team.usOppErrors }));
    lines.push(t('share.lost', { n: team.themOurErrors + team.themOppPlay, ours: team.themOurErrors }));
    const text = lines.join('\n');

    if (navigator.share) {
      navigator.share({ text }).catch(() => {});
    } else if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(() => VB.ui.toast(t('stats.copied')), () => showText(text));
    } else {
      showText(text);
    }
  }

  function showText(text) {
    VB.ui.dialog({
      title: t('stats.summaryTitle'),
      content: h('textarea', { class: 'input share-text', readonly: true, rows: '10' }, text),
      buttons: [{ label: t('common.close'), value: true, class: 'btn-primary' }],
    });
  }
})();
