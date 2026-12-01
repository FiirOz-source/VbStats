/* Match tab: scoreboard + recording players' actions */
(function () {
  'use strict';
  const VB = window.VB;
  const { h, icon } = VB.ui;
  const t = (key, p) => VB.t(key, p);

  VB.views.live = {
    render(m) {
      const page = h('div', { class: 'page live' });
      const set = VB.activeSet(m);
      page.append(scoreboard(m, set));
      if (!set) {
        page.append(idleCard(m));
        return page;
      }
      page.append(actionBar(m, set));
      page.append(courtCards(m, set));
      page.append(h('p', { class: 'hint' }, t('live.hint')));
      return page;
    },
  };

  const scoreLine = (m, us, them) => `${m.teamName} ${us} – ${them} ${m.opponentName}`;

  // ---------------------------------------------------------------- Scoreboard
  function scoreboard(m, set) {
    const shown = set || VB.lastSet(m);
    const sc = shown ? VB.score(shown) : { us: 0, them: 0 };
    const sw = VB.setsWon(m);
    const serving = set ? VB.servingTeam(set) : null;

    const panel = (side, name, val) => h('button', {
      class: `team-panel ${side}` + (serving === side ? ' serving' : ''),
      disabled: !set,
      'aria-label': side === 'us' ? t('live.pointUs') : t('live.pointThem'),
      onclick: () => manualPoint(m, side),
    },
    h('div', { class: 'team-name' }, name),
    h('div', { class: 'score' }, String(val)),
    set ? h('div', { class: 'plus-hint' }, '+1') : null,
    serving === side ? h('span', { class: 'serve-ball', title: t('live.serving') }, icon('ball')) : null);

    const target = set ? VB.setTarget(m, m.sets.indexOf(set)) : null;
    const center = h('div', { class: 'set-center' },
      h('div', { class: 'set-label' }, set ? t('live.set', { n: set.number }) : m.finished ? t('live.final') : t('live.sets')),
      h('div', { class: 'sets-won' }, `${sw.us}-${sw.them}`),
      target ? h('div', { class: 'set-target' }, t('live.target', { n: target })) : null,
      h('div', { class: 'prev-sets' }, m.sets.filter((s) => s.finished).map((s) => {
        const x = VB.score(s);
        return h('span', { class: x.us > x.them ? 'w' : 'l' }, `${x.us}-${x.them}`);
      })));

    return h('div', { class: 'scoreboard' }, panel('us', m.teamName, sc.us), center, panel('them', m.opponentName, sc.them));
  }

  function manualPoint(m, side) {
    const ev = VB.recordPoint(m, side);
    if (ev) afterEvent(m, ev);
  }

  // ---------------------------------------------------------------- Undo / last action bar
  function actionBar(m, set) {
    const last = set.events[set.events.length - 1];
    return h('div', { class: 'action-bar' },
      h('button', { class: 'btn btn-soft undo-btn', disabled: !last, onclick: () => doUndo(m) }, icon('undo'), t('common.undo')),
      h('button', { class: 'last-event', onclick: () => openHistory(m) },
        h('span', { class: 'le-body' },
          h('span', { class: 'le-label' }, last ? t('live.lastAction') : t('live.history')),
          h('span', { class: 'le-text' }, last ? VB.eventLabel(m, last) : t('live.noActionsYet'))),
        icon('history')));
  }

  function doUndo(m) {
    const e = VB.undo(m);
    if (!e) return;
    VB.refreshAutoEnd(m);
    VB.render();
    VB.ui.toast(t('common.undone', { label: VB.eventLabel(m, e) }));
  }

  // ---------------------------------------------------------------- Players on court
  function courtCards(m, set) {
    const court = h('div', { class: 'live-court' }, h('div', { class: 'live-net' }));
    const stats = VB.computeStats(m, m.sets.indexOf(set));
    VB.ROLE_KEYS.forEach((role) => {
      const pid = m.lineup[role];
      const p = pid && VB.getPlayer(m, pid);
      if (!p) {
        court.append(h('button', { class: `pc ${role} empty`, onclick: () => VB.go(`#/match/${m.id}/lineup`) },
          h('div', { class: 'pc-role' }, VB.roleLabel(role)),
          h('div', { class: 'pc-name' }, '—'),
          h('div', { class: 'pc-stats' }, t('live.choosePlayer'))));
        return;
      }
      const row = stats.rows.find((r) => r.id === pid);
      const d = row && row.d.actions ? row.d : null;
      court.append(h('button', { class: `pc ${role}`, onclick: () => openActions(m, p, role) },
        h('div', { class: 'pc-role' }, VB.roleLabel(role)),
        h('div', { class: 'pc-name' }, p.name),
        h('div', { class: 'pc-stats' }, d
          ? [h('span', { class: 'pos' }, t('live.points', { n: d.points })), h('span', { class: 'sep' }, '·'), h('span', { class: 'neg' }, t('live.lost', { n: d.lost }))]
          : t('live.noActions'))));
    });
    return court;
  }

  // ---------------------------------------------------------------- Recording an action
  function openActions(m, p, role) {
    let pending = null;
    const sheet = VB.ui.sheet((close) => {
      const box = h('div', { class: 'act-sheet' }, VB.ui.sheetHead(p.name, VB.roleLabel(role), close));
      VB.CATEGORIES.forEach((cat) => {
        box.append(h('div', { class: 'act-row' },
          h('div', { class: 'act-label' }, VB.categoryLabel(cat.key)),
          h('div', { class: 'act-btns' }, cat.actions.map((a) => {
            const id = cat.key + '.' + a.key;
            return h('button', {
              class: `act-btn tone-${a.tone}` + (a.point ? ' gives-' + a.point : ''),
              'data-action': id,
              onclick: () => onAction(id),
            }, VB.actionLabel(id));
          }))));
      });
      box.append(h('div', { class: 'act-legend' },
        h('span', null, h('i', { class: 'dot us' }), t('live.legendUs')),
        h('span', null, h('i', { class: 'dot them' }), t('live.legendThem'))));
      return box;
    });
    sheet.onClose = () => { if (pending) afterEvent(m, pending); };

    function onAction(actionId) {
      const ev = VB.recordStat(m, p.id, actionId);
      if (!ev) { sheet.close(); return; }
      pending = ev;
      if (VB.ACTIONS[actionId].askAssist) {
        VB.render(); // the score updates behind the sheet
        sheet.setContent(assistChooser(m, ev, p, () => sheet.close()));
        return;
      }
      sheet.close();
    }
  }

  function assistChooser(m, ev, attacker, done) {
    const others = VB.ROLE_KEYS
      .map((role) => ({ role, pid: m.lineup[role] }))
      .filter((x) => x.pid && x.pid !== attacker.id && VB.getPlayer(m, x.pid));
    others.sort((a, b) => (b.role === 'setter') - (a.role === 'setter'));
    return h('div', { class: 'assist' },
      VB.ui.sheetHead(t('live.assistTitle'), t('live.assistSub', { name: attacker.name }), null),
      h('div', { class: 'assist-grid' }, others.map((o) => h('button', {
        class: 'assist-btn' + (o.role === 'setter' ? ' main' : ''),
        'data-pid': o.pid,
        onclick: () => { VB.setAssist(m, ev, o.pid); done(); },
      }, h('strong', null, VB.playerName(m, o.pid)), h('span', null, VB.roleLabel(o.role))))),
      h('button', { class: 'btn btn-soft btn-block', onclick: done }, t('live.noAssist')));
  }

  function afterEvent(m, ev) {
    VB.render();
    const tag = ev.point === 'us' ? ` · +1 ${m.teamName}` : ev.point === 'them' ? ` · +1 ${m.opponentName}` : '';
    VB.ui.toast(VB.eventLabel(m, ev) + tag, {
      tone: ev.point || null,
      action: { label: t('common.undo'), onClick: () => undoEvent(m, ev) },
    });
    if (ev.point) maybeEndSet(m);
  }

  function undoEvent(m, ev) {
    const set = VB.activeSet(m);
    if (!set || !VB.deleteEvent(m, set, ev.id)) return;
    VB.refreshAutoEnd(m);
    VB.render();
    VB.ui.toast(t('common.undone', { label: VB.eventLabel(m, ev) }));
  }

  // ---------------------------------------------------------------- End of set / match
  async function maybeEndSet(m) {
    const set = VB.activeSet(m);
    if (!set) return;
    const w = VB.setOverWinner(m, set);
    if (!w) {
      if (set.noAutoEnd) { set.noAutoEnd = false; VB.store.save(); }
      return;
    }
    if (set.noAutoEnd) return;
    const sc = VB.score(set);
    const res = await VB.ui.dialog({
      title: t('live.endSetTitle', { n: set.number }),
      message: scoreLine(m, sc.us, sc.them),
      buttons: [
        { label: t('live.keepPlaying'), value: 'continue' },
        { label: t('live.confirmEndSet'), value: 'end', class: 'btn-primary' },
      ],
    });
    if (res === 'end') VB.endSetFlow(m);
    else { set.noAutoEnd = true; VB.store.save(); }
  }

  const resultTitle = (r) => (r === 'us' ? t('live.victory') : r === 'them' ? t('live.defeat') : t('status.matchOver'));

  VB.endSetFlow = async function (m) {
    const s = VB.finishSet(m);
    if (!s) return;
    if (m.finished) {
      VB.render();
      const sw = VB.setsWon(m);
      await VB.ui.dialog({
        title: resultTitle(VB.matchResult(m)),
        message: scoreLine(m, sw.us, sw.them),
        buttons: [{ label: t('live.viewStats'), value: 'stats', class: 'btn-primary' }],
      });
      VB.go(`#/match/${m.id}/stats`);
    } else {
      VB.ui.toast(t('live.setFinished', { n: s.number, next: s.number + 1 }));
      VB.go(`#/match/${m.id}/lineup`);
    }
  };

  function idleCard(m) {
    if (m.finished) {
      const sw = VB.setsWon(m);
      return h('div', { class: 'card idle' },
        h('div', { class: 'idle-title' }, resultTitle(VB.matchResult(m))),
        h('p', { class: 'muted' }, scoreLine(m, sw.us, sw.them)),
        h('button', { class: 'btn btn-primary btn-block', onclick: () => VB.go(`#/match/${m.id}/stats`) }, icon('chart'), t('live.viewStats')));
    }
    const n = m.sets.length + 1;
    return h('div', { class: 'card idle' },
      h('div', { class: 'idle-title' }, m.sets.length ? t('live.upNext', { n }) : t('live.notStarted')),
      h('p', { class: 'muted' }, t('live.checkLineup')),
      h('button', { class: 'btn btn-primary btn-block', onclick: () => VB.go(`#/match/${m.id}/lineup`) }, icon('court'), t('lineup.title', { n })));
  }

  // ---------------------------------------------------------------- History
  function openHistory(m) {
    const set = VB.activeSet(m) || VB.lastSet(m);
    if (!set) { VB.ui.toast(t('live.noSetYet')); return; }
    VB.ui.sheet((close) => {
      const box = h('div', { class: 'history' });
      const build = () => {
        box.replaceChildren(VB.ui.sheetHead(t('live.historyTitle', { n: set.number }), t('live.historySub', { n: set.events.length }), close));
        let us = 0, them = 0;
        const items = set.events.map((e) => {
          if (e.point === 'us') us++;
          else if (e.point === 'them') them++;
          return { e, us, them };
        }).reverse();
        if (!items.length) box.append(h('p', { class: 'muted center' }, t('live.noActionsInSet')));
        items.forEach(({ e, us, them }) => box.append(h('div', { class: 'hist-row' },
          h('span', { class: 'hist-score' + (e.point ? ' pt-' + e.point : '') }, `${us}-${them}`),
          h('span', { class: 'hist-label' }, VB.eventLabel(m, e)),
          h('button', {
            class: 'icon-btn danger',
            'aria-label': t('common.delete'),
            onclick: () => {
              VB.deleteEvent(m, set, e.id);
              VB.refreshAutoEnd(m);
              build();
              VB.render();
            },
          }, icon('trash')))));
      };
      build();
      return box;
    });
  }
  VB.openHistory = openHistory;

  // ---------------------------------------------------------------- Match menu
  VB.matchMenu = function (m) {
    const set = VB.activeSet(m);
    const items = [];
    if (m.sets.length) items.push({ label: t('live.menuHistory'), icon: 'history', run: () => openHistory(m) });
    if (set) {
      items.push({
        label: t('live.endSet', { n: set.number }),
        icon: 'flag',
        run: async () => {
          const sc = VB.score(set);
          const ok = await VB.ui.confirm(t('live.endSetConfirm', { n: set.number }), t('live.score', { score: scoreLine(m, sc.us, sc.them) }), t('common.end'));
          if (ok) VB.endSetFlow(m);
        },
      });
    }
    if (!set && m.sets.length) {
      items.push({
        label: t('live.reopenSet', { n: m.sets.length }),
        icon: 'refresh',
        run: () => {
          VB.reopenLastSet(m);
          VB.go(`#/match/${m.id}/live`);
          VB.ui.toast(t('live.setReopened', { n: m.sets.length }));
        },
      });
    }
    if (!m.finished && m.sets.length) {
      items.push({
        label: t('live.endMatch'),
        icon: 'flag',
        run: async () => {
          if (await VB.ui.confirm(t('live.endMatchTitle'), t('live.endMatchText'), t('common.end'))) {
            VB.finishMatch(m);
            VB.go(`#/match/${m.id}/stats`);
          }
        },
      });
    }
    items.push({ label: t('settings.title'), icon: 'settings', run: VB.openSettings });
    items.push({
      label: t('match.delete'),
      icon: 'trash',
      danger: true,
      run: async () => {
        if (await VB.ui.confirm(t('match.deleteTitle'), t('match.deleteTextShort'), t('common.delete'), true)) {
          VB.deleteMatch(m.id);
          VB.go('#/');
        }
      },
    });
    VB.ui.sheet((close) => h('div', { class: 'menu' },
      VB.ui.sheetHead(`${m.teamName} vs ${m.opponentName}`, null, close),
      items.map((it) => h('button', {
        class: 'menu-item' + (it.danger ? ' danger' : ''),
        onclick: () => { close(); it.run(); },
      }, icon(it.icon), it.label))));
  };
})();
