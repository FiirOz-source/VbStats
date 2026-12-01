/* Players tab: match info, players in the match, roster, format */
(function () {
  'use strict';
  const VB = window.VB;
  const { h, icon } = VB.ui;
  const t = (key, p) => VB.t(key, p);
  const save = () => VB.store.save();

  VB.views.players = {
    render(m) {
      const st = VB.store.state;
      const page = h('div', { class: 'page players' });

      // --- Match
      page.append(h('div', { class: 'section-title' }, t('players.match')));
      page.append(h('div', { class: 'card form' },
        field(t('players.myTeam'), textInput(m.teamName, t('players.myTeamPlaceholder'), (v) => {
          m.teamName = v.trim() || t('defaults.team');
          st.prefs.teamName = v.trim();
          save();
          VB.renderTopbar();
        })),
        field(t('players.opponent'), textInput(m.opponentName, t('players.opponentPlaceholder'), (v) => {
          m.opponentName = v.trim() || t('defaults.opponent');
          save();
          VB.renderTopbar();
        }))));

      // --- Players in this match
      page.append(h('div', { class: 'section-title' }, t('players.matchPlayers', { n: m.players.length })));
      const list = h('div', { class: 'card player-list' });
      if (!m.players.length) list.append(h('p', { class: 'muted small', style: { margin: '0 0 8px' } }, t('players.emptyHint')));
      m.players.forEach((p) => list.append(playerRow(m, p)));
      list.append(addRow(m));
      page.append(list);

      // --- Other roster players (not in this match)
      const others = st.roster.filter((r) => !m.players.some((p) => p.id === r.id));
      if (others.length) {
        page.append(h('div', { class: 'section-title' }, t('players.otherRoster')));
        page.append(h('div', { class: 'card' },
          h('div', { class: 'roster-chips' }, others.map((r) => h('div', { class: 'roster-chip' },
            h('button', { class: 'rc-add', onclick: () => { VB.addRosterPlayerToMatch(m, r.id); VB.render(); } }, icon('plus'), r.name),
            h('button', {
              class: 'rc-del',
              'aria-label': t('players.removeFromRoster', { name: r.name }),
              onclick: async () => {
                const ok = await VB.ui.confirm(t('players.removeFromRosterTitle', { name: r.name }), t('players.removeFromRosterText'), t('common.remove'), true);
                if (ok) { VB.deleteFromRoster(r.id); VB.render(); }
              },
            }, icon('x'))))),
          h('p', { class: 'muted small', style: { marginBottom: 0 } }, t('players.rosterHint'))));
      }

      // --- Format
      page.append(h('div', { class: 'section-title' }, t('players.format')));
      const setFormat = (k, v) => {
        m.format[k] = v;
        st.prefs.format = Object.assign({}, m.format);
        save();
      };
      page.append(h('div', { class: 'card form' },
        field(t('players.pointsPerSet'), VB.ui.stepper(m.format.pointsPerSet, 5, 50, (v) => setFormat('pointsPerSet', v))),
        field(t('players.decidingSet'), VB.ui.stepper(m.format.lastSetPoints, 5, 50, (v) => setFormat('lastSetPoints', v))),
        field(t('players.setsToWin'), VB.ui.segmented([[1, '1'], [2, '2'], [3, '3'], [0, t('players.open')]], m.format.setsToWin, (v) => { setFormat('setsToWin', v); VB.render(); }, 'seg-compact'))));
      const n = m.format.setsToWin;
      page.append(h('p', { class: 'muted small note' }, n
        ? t('players.formatNote', { n, set: n * 2 - 1, points: m.format.lastSetPoints })
        : t('players.openFormatNote')));

      if (!m.sets.length) {
        page.append(h('button', {
          class: 'btn btn-primary btn-block btn-lg',
          disabled: m.players.length < 4,
          onclick: () => VB.go(`#/match/${m.id}/lineup`),
        }, icon('court'), t('players.toLineup')));
      }
      return page;
    },
  };

  function field(label, control) {
    return h('div', { class: 'field' }, h('span', { class: 'field-label' }, label), control);
  }

  function textInput(value, placeholder, onInput) {
    return h('input', {
      class: 'input',
      type: 'text',
      value,
      placeholder,
      autocomplete: 'off',
      autocapitalize: 'words',
      oninput: (e) => onInput(e.target.value),
    });
  }

  const nextGender = (g) => (g === 'M' ? 'F' : g === 'F' ? '' : 'M');

  function playerRow(m, p) {
    const g = h('button', {
      class: 'gender g-' + (p.gender || 'none'),
      'aria-label': t('gender.toggle'),
      onclick: () => {
        p.gender = nextGender(p.gender);
        VB.syncRosterPlayer(p);
        save();
        g.className = 'gender g-' + (p.gender || 'none');
        g.textContent = VB.genderLabel(p.gender);
      },
    }, VB.genderLabel(p.gender));
    const input = h('input', {
      class: 'input',
      type: 'text',
      value: p.name,
      placeholder: t('players.namePlaceholder'),
      autocomplete: 'off',
      autocapitalize: 'words',
      oninput: (e) => {
        p.name = e.target.value;
        VB.syncRosterPlayer(p);
        save();
      },
      onblur: (e) => {
        if (!p.name.trim()) {
          p.name = t('defaults.player');
          e.target.value = p.name;
          VB.syncRosterPlayer(p);
          save();
        }
      },
    });
    const role = VB.roleOf(m.lineup, p.id);
    return h('div', { class: 'player-row' },
      g,
      input,
      role ? h('span', { class: 'role-pill' }, VB.roleLabel(role)) : null,
      h('button', {
        class: 'icon-btn danger',
        'aria-label': t('players.removeFromMatch', { name: p.name }),
        onclick: () => {
          if (!VB.removePlayerFromMatch(m, p.id)) {
            VB.ui.toast(t('players.hasStats', { name: p.name }));
            return;
          }
          VB.render();
        },
      }, icon('x')));
  }

  function addRow(m) {
    const input = h('input', {
      class: 'input',
      id: 'add-player',
      type: 'text',
      placeholder: t('players.newPlayerPlaceholder'),
      autocomplete: 'off',
      autocapitalize: 'words',
      enterkeyhint: 'done',
      onkeydown: (e) => { if (e.key === 'Enter') add(); },
    });
    function add() {
      const name = input.value.trim();
      if (!name) { input.focus(); return; }
      VB.addPlayer(m, name);
      VB.render();
      const again = document.getElementById('add-player');
      if (again) again.focus();
    }
    return h('div', { class: 'player-row add' }, input, h('button', { class: 'btn btn-primary', onclick: add }, icon('plus'), t('players.add')));
  }
})();
