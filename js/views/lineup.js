/* Lineup tab: drawn court + bench, drag and drop players onto positions */
(function () {
  'use strict';
  const VB = window.VB;
  const { h, icon } = VB.ui;
  const t = (key, p) => VB.t(key, p);

  let selected = null;
  let currentMatchId = null;

  const POS = { setter: [50, 19], outside: [21, 50], opposite: [79, 50], libero: [50, 81] };

  VB.views.lineup = {
    render(m) {
      if (currentMatchId !== m.id) { selected = null; currentMatchId = m.id; }
      if (selected && !VB.getPlayer(m, selected)) selected = null;
      const set = VB.activeSet(m);
      const page = h('div', { class: 'page lineup' });

      const title = set ? t('status.setInProgress', { n: set.number })
        : m.finished ? t('status.matchOver')
        : t('lineup.title', { n: m.sets.length + 1 });
      page.append(h('div', { class: 'lineup-head' },
        h('div', null,
          h('div', { class: 'lh-title' }, title),
          h('div', { class: 'lh-sub' }, selected
            ? t('lineup.selected', { name: VB.playerName(m, selected) })
            : t('lineup.hint'))),
        mixBadge(m)));

      // --- Court
      const court = h('div', { class: 'court' }, h('div', { class: 'court-attack' }));
      VB.ROLE_KEYS.forEach((role) => {
        const pid = m.lineup[role];
        const p = pid && VB.getPlayer(m, pid);
        const [x, y] = POS[role];
        court.append(h('div', {
          class: 'slot' + (p ? ' filled' : ''),
          'data-drop': role,
          style: { left: x + '%', top: y + '%' },
          onclick: () => onSlotTap(m, role),
        },
        p ? token(m, p) : h('div', { class: 'slot-ph' }, VB.roleShort(role)),
        h('div', { class: 'slot-role' }, VB.roleLabel(role))));
      });
      page.append(h('div', { class: 'court-outer' }, h('div', { class: 'court-net' }, h('span', null, t('lineup.net'))), court));

      // --- Bench
      const benchPlayers = m.players.filter((p) => !VB.roleOf(m.lineup, p.id));
      page.append(h('div', { class: 'bench', 'data-drop': 'bench', onclick: () => onBenchTap(m) },
        h('div', { class: 'bench-title' }, t('lineup.bench', { n: benchPlayers.length })),
        benchPlayers.length
          ? h('div', { class: 'bench-tokens' }, benchPlayers.map((p) => token(m, p)))
          : h('div', { class: 'muted small' }, m.players.length ? t('lineup.allOnCourt') : t('lineup.noPlayers'))));

      page.append(footer(m, set));
      return page;
    },
  };

  function mixBadge(m) {
    const onCourt = VB.ROLE_KEYS.map((k) => VB.getPlayer(m, m.lineup[k])).filter(Boolean);
    const men = onCourt.filter((p) => p.gender === 'M').length;
    const women = onCourt.filter((p) => p.gender === 'F').length;
    if (!men && !women) return null;
    return h('div', { class: 'mix-badge' },
      h('span', { class: 'g-M' }, `${men} ${VB.genderLabel('M')}`),
      h('span', { class: 'g-F' }, `${women} ${VB.genderLabel('F')}`));
  }

  function token(m, p) {
    const el = h('div', {
      class: 'token' + (selected === p.id ? ' selected' : ''),
      'data-pid': p.id,
      onclick: (e) => e.stopPropagation(), // taps are handled by the pointer events
    },
    h('div', { class: 'token-circle' }, VB.initials(p.name), p.gender ? h('span', { class: 'token-g g-' + p.gender }, VB.genderLabel(p.gender)) : null),
    h('div', { class: 'token-name' }, p.name));
    el.addEventListener('pointerdown', (ev) => startDrag(ev, m, p, el));
    return el;
  }

  // ---------------------------------------------------------------- Drag and drop
  function dropTargetAt(x, y) {
    const el = document.elementFromPoint(x, y);
    return el ? el.closest('[data-drop]') : null;
  }

  function startDrag(ev, m, p, el) {
    if (ev.button != null && ev.button !== 0) return;
    ev.preventDefault();
    ev.stopPropagation();
    const sx = ev.clientX, sy = ev.clientY, pointerId = ev.pointerId;
    let ghost = null, hoverEl = null;

    const onMove = (e) => {
      if (e.pointerId !== pointerId) return;
      if (!ghost) {
        if (Math.hypot(e.clientX - sx, e.clientY - sy) < 8) return;
        ghost = el.cloneNode(true);
        ghost.classList.add('drag-ghost');
        ghost.classList.remove('selected');
        document.body.append(ghost);
        el.classList.add('drag-source');
      }
      e.preventDefault();
      ghost.style.left = e.clientX + 'px';
      ghost.style.top = e.clientY + 'px';
      const target = dropTargetAt(e.clientX, e.clientY);
      if (target !== hoverEl) {
        if (hoverEl) hoverEl.classList.remove('drop-hover');
        hoverEl = target;
        if (hoverEl) hoverEl.classList.add('drop-hover');
      }
    };
    const finish = (e, cancelled) => {
      if (e.pointerId !== pointerId) return;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      if (hoverEl) hoverEl.classList.remove('drop-hover');
      if (!ghost) {
        if (!cancelled) onTokenTap(m, p);
        return;
      }
      ghost.remove();
      el.classList.remove('drag-source');
      if (cancelled) return;
      const target = dropTargetAt(e.clientX, e.clientY);
      if (target) applyMove(m, p.id, target.dataset.drop);
    };
    const onUp = (e) => finish(e, false);
    const onCancel = (e) => finish(e, true);
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
  }

  // ---------------------------------------------------------------- Tap mode
  function onTokenTap(m, p) {
    if (selected && selected !== p.id) {
      const role = VB.roleOf(m.lineup, p.id);
      if (role) { applyMove(m, selected, role); return; }
      const selRole = VB.roleOf(m.lineup, selected);
      if (selRole) { applyMove(m, p.id, selRole); return; }
    }
    selected = selected === p.id ? null : p.id;
    VB.render();
  }

  function onSlotTap(m, role) {
    if (selected) applyMove(m, selected, role);
  }

  function onBenchTap(m) {
    if (selected && VB.roleOf(m.lineup, selected)) applyMove(m, selected, 'bench');
  }

  function applyMove(m, pid, target) {
    const set = VB.activeSet(m);
    const before = Object.assign({}, m.lineup);
    VB.placePlayer(m.lineup, pid, target);
    selected = null;
    VB.store.save();
    VB.render();
    if (set) {
      // During a set: announce who comes in / goes out.
      const out = VB.ROLE_KEYS.map((k) => before[k]).filter((id) => id && !VB.roleOf(m.lineup, id));
      const inn = VB.ROLE_KEYS.map((k) => m.lineup[k]).filter((id) => id && !VB.roleOf(before, id));
      if (inn.length && out.length) VB.ui.toast(t('lineup.substitution', { in: VB.playerName(m, inn[0]), out: VB.playerName(m, out[0]) }));
    }
  }

  // ---------------------------------------------------------------- Footer
  function footer(m, set) {
    if (set) {
      return h('div', { class: 'lineup-foot' },
        h('p', { class: 'muted small center' }, t('lineup.liveNote')),
        h('button', { class: 'btn btn-primary btn-block btn-lg', onclick: () => VB.go(`#/match/${m.id}/live`) }, icon('score'), t('lineup.backToMatch')));
    }
    if (m.finished) {
      return h('div', { class: 'lineup-foot' }, h('p', { class: 'muted small center' }, t('lineup.matchOverNote')));
    }
    const complete = VB.lineupComplete(m.lineup);
    const n = m.sets.length + 1;
    return h('div', { class: 'lineup-foot' },
      h('div', { class: 'card form' },
        h('div', { class: 'field' },
          h('span', { class: 'field-label' }, icon('ball', 'inline'), ' ', t('lineup.firstServe')),
          VB.ui.segmented([['us', m.teamName], ['them', m.opponentName]], m.nextFirstServe, (v) => {
            m.nextFirstServe = v;
            VB.store.save();
            VB.render();
          }, 'seg-serve'))),
      h('button', {
        class: 'btn btn-primary btn-block btn-lg',
        disabled: !complete,
        onclick: () => {
          VB.startSet(m, m.nextFirstServe);
          VB.go(`#/match/${m.id}/live`);
        },
      }, icon('play'), t('lineup.startSet', { n })),
      complete ? null : h('p', { class: 'muted small center' }, t('lineup.placeFour')));
  }
})();
