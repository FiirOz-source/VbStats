(async function () {
  'use strict';
  const VB = window.VB;
  const out = [];
  let pass = 0, fail = 0;
  const ok = (c, msg) => { if (c) pass++; else fail++; out.push((c ? 'PASS ' : 'FAIL ') + msg); };
  const eq = (a, b, msg) => {
    const sa = JSON.stringify(a), sb = JSON.stringify(b);
    ok(sa === sb, `${msg} → ${sa}${sa === sb ? '' : '   (expected ' + sb + ')'}`);
  };
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const tick = () => new Promise((r) => setTimeout(r, 0));
  const show = (m, tab) => { VB.route = { name: 'match', matchId: m.id, tab }; VB.render(); };
  const lastSheet = () => $$('#overlays .sheet.open').pop();
  const btnByText = (root, text) => $$('button', root).find((b) => b.textContent.trim() === text);
  const center = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

  function pointer(type, el, x, y) {
    el.dispatchEvent(new PointerEvent(type, {
      bubbles: true, cancelable: true, clientX: x, clientY: y,
      pointerId: 1, pointerType: 'touch', isPrimary: true, button: 0,
    }));
  }
  function drag(fromEl, toEl) {
    const [x0, y0] = center(fromEl);
    const [x1, y1] = center(toEl);
    pointer('pointerdown', fromEl, x0, y0);
    for (let i = 1; i <= 6; i++) {
      const x = x0 + ((x1 - x0) * i) / 6, y = y0 + ((y1 - y0) * i) / 6;
      pointer('pointermove', document.elementFromPoint(x, y) || document.body, x, y);
    }
    pointer('pointerup', document.elementFromPoint(x1, y1) || document.body, x1, y1);
  }
  function tap(el) {
    const [x, y] = center(el);
    pointer('pointerdown', el, x, y);
    pointer('pointerup', el, x, y);
  }

  /** Lists every key path of a locale, with plurals marked so their shape is compared too. */
  function keyPaths(obj, prefix = '') {
    return Object.keys(obj).flatMap((k) => {
      const v = obj[k], path = prefix + k;
      return v && typeof v === 'object' ? keyPaths(v, path + '.') : [path];
    }).sort();
  }

  try {
    VB.i18n.setLang('en');
    VB.store.load();

    // ------------------------------------------------ 0. Translations
    const en = keyPaths(VB.locales.en), fr = keyPaths(VB.locales.fr);
    eq(en.filter((k) => !fr.includes(k)), [], 'every English key exists in French');
    eq(fr.filter((k) => !en.includes(k)), [], 'every French key exists in English');
    eq(VB.t('lineup.bench', { n: 3 }), 'Bench (3)', 'placeholder');
    eq([VB.t('live.points', { n: 0 }), VB.t('live.points', { n: 1 }), VB.t('live.points', { n: 2 })], ['0 pts', '1 pt', '2 pts'], 'English plurals');
    VB.i18n.setLang('fr');
    eq([VB.t('live.points', { n: 0 }), VB.t('live.points', { n: 1 }), VB.t('live.points', { n: 2 })], ['0 pt', '1 pt', '2 pts'], 'French plurals (0 is singular)');
    eq(VB.roleLabel('opposite'), 'Pointu', 'French position label');
    VB.i18n.setLang('en');
    eq(VB.t('no.such.key'), 'no.such.key', 'unknown key falls back to the key');
    const categoryKeys = VB.CATEGORIES.map((c) => c.key).sort();
    eq(Object.keys(VB.locales.en.category).sort(), categoryKeys, 'every action category has a label');
    eq(Object.keys(VB.ACTIONS).filter((id) => VB.actionLabel(id) === 'action.' + id), [], 'every action has a label');

    // ------------------------------------------------ 1. Roster & match
    const m = VB.createMatch();
    eq([m.teamName, m.opponentName], ['Us', 'Opponent'], 'default team names follow the language');
    ['Tom', 'Léa', 'Max', 'Zoé', 'Hugo'].forEach((n) => VB.addPlayer(m, n));
    eq(m.players.length, 5, 'players added to the match');
    eq(VB.store.state.roster.length, 5, 'roster synced');
    const [tom, lea, max, zoe, hugo] = m.players.map((p) => p.id);

    // ------------------------------------------------ 2. Lineup
    VB.placePlayer(m.lineup, tom, 'setter');
    VB.placePlayer(m.lineup, lea, 'outside');
    VB.placePlayer(m.lineup, max, 'opposite');
    eq(VB.lineupComplete(m.lineup), false, 'lineup incomplete with 3 players');
    VB.placePlayer(m.lineup, zoe, 'libero');
    eq(VB.lineupComplete(m.lineup), true, 'lineup complete with 4 players');
    VB.placePlayer(m.lineup, hugo, 'opposite');
    eq([m.lineup.opposite, VB.roleOf(m.lineup, max)], [hugo, null], 'bench → occupied position: the occupant goes back to the bench');
    VB.placePlayer(m.lineup, tom, 'outside');
    eq([m.lineup.outside, m.lineup.setter], [tom, lea], 'position → position: swap');
    VB.placePlayer(m.lineup, lea, 'bench');
    eq(m.lineup.setter, null, 'back to the bench');
    VB.placePlayer(m.lineup, lea, 'setter');
    VB.placePlayer(m.lineup, tom, 'setter');
    eq(m.lineup, { setter: tom, outside: lea, opposite: hugo, libero: zoe }, 'final lineup');

    // ------------------------------------------------ 3. Score & serve
    const s1 = VB.startSet(m, 'them');
    eq(VB.servingTeam(s1), 'them', 'opponent serves first');
    VB.recordStat(m, zoe, 'rec.r3');
    eq(VB.score(s1), { us: 0, them: 0 }, 'reception: no point');
    const k = VB.recordStat(m, lea, 'att.kill');
    VB.setAssist(m, k, tom);
    eq(VB.score(s1), { us: 1, them: 0 }, 'attack kill: +1 us');
    eq(VB.servingTeam(s1), 'us', 'serve won back after the point');
    eq(VB.eventLabel(m, k), 'Léa · Attack: kill (set by Tom)', 'event label');
    VB.recordStat(m, hugo, 'srv.err');
    eq(VB.score(s1), { us: 1, them: 1 }, 'service error: +1 opponent');
    VB.recordPoint(m, 'us');
    VB.recordPoint(m, 'them');
    eq(VB.score(s1), { us: 2, them: 2 }, 'manual points');
    VB.recordStat(m, hugo, 'srv.ace');
    const u = VB.undo(m);
    eq([u.action, VB.score(s1)], ['srv.ace', { us: 2, them: 2 }], 'undo the last action');

    // ------------------------------------------------ 4. Stats
    let st = VB.computeStats(m);
    const row = (id) => st.rows.find((r) => r.id === id);
    eq(row(tom).c.set.assist, 1, 'assist credited to the setter');
    eq(row(lea).d.killPct, 1, 'Léa attack %');
    eq(row(hugo).d.srvPct, 0, 'Hugo serve % (1 error)');
    eq(row(zoe).d.recAvg, 3, 'Zoé reception rating');
    eq(st.team, { usActions: 1, usOppErrors: 1, themOurErrors: 1, themOppPlay: 1 }, 'team points breakdown');
    ['att.kill', 'att.kill', 'att.kill', 'att.err', 'att.in'].forEach((a) => VB.recordStat(m, hugo, a));
    st = VB.computeStats(m);
    eq([row(hugo).d.killPct, row(hugo).d.attEff], [0.6, 0.4], 'attack: 3 kills / 1 error / 1 in play → 60 % and 40 % efficiency');
    eq([row(hugo).d.points, row(hugo).d.lost, row(hugo).d.plusMinus], [3, 2, 1], 'Hugo points / lost / +/−');
    eq(st.total.d.points, 4, 'team total of points won by players');
    eq(VB.computeStats(m, 0).rows.length, m.players.length, 'stats filtered by set');

    // ------------------------------------------------ 4b. Player rating
    const rate = (counts) => {
      const c = VB.emptyCounters();
      for (const id in counts) { const [cat, key] = id.split('.'); c[cat][key] = counts[id]; }
      return VB.deriveStats(c).rating;
    };
    const weights = VB.RATING.weights;
    eq(Object.keys(VB.ACTIONS).concat('set.assist').filter((id) => { const [cat, key] = id.split('.'); return typeof (weights[cat] || {})[key] !== 'number'; }), [], 'every action has a rating weight');
    eq(rate({}), null, 'no action: no rating');
    eq(rate({ 'srv.in': 10 }), 50, 'neutral actions only: 50');
    const great = rate({ 'att.kill': 15, 'att.in': 5, 'srv.ace': 3, 'srv.in': 10, 'rec.r3': 8, 'def.ok': 6 });
    const awful = rate({ 'att.err': 10, 'att.blk': 5, 'srv.err': 6, 'rec.r0': 5, 'def.err': 6, 'oth.err': 3 });
    ok(great >= 85 && great <= 100 && awful >= 0 && awful <= 15, `great game ${great}/100, awful game ${awful}/100`);
    ok(rate({ 'srv.ace': 1 }) < rate({ 'srv.ace': 5 }), 'a single good action stays close to 50');
    ok(rate({ 'att.kill': 5, 'att.err': 1 }) < rate({ 'att.kill': 5 }), 'an error lowers the rating');
    ok(row(tom).d.rating > 50, 'an assist raises the setter’s rating');

    // ------------------------------------------------ 5. End of set / match
    while (VB.score(s1).us < 24) VB.recordPoint(m, 'us');
    while (VB.score(s1).them < 24) VB.recordPoint(m, 'them');
    eq(VB.setOverWinner(m, s1), null, '24-24: set not over');
    VB.recordPoint(m, 'us');
    eq(VB.setOverWinner(m, s1), null, '25-24: a 2-point lead is required');
    VB.recordPoint(m, 'us');
    eq(VB.setOverWinner(m, s1), 'us', '26-24: set won');
    VB.finishSet(m);
    eq([VB.setsWon(m), m.nextFirstServe, m.finished], [{ us: 1, them: 0 }, 'us', false], 'set 1 closed, first serve alternates');
    const s2 = VB.startSet(m, 'us');
    while (!VB.setOverWinner(m, s2)) VB.recordPoint(m, 'them');
    VB.finishSet(m);
    const s3 = VB.startSet(m);
    eq(VB.setTarget(m, 2), 15, 'deciding set to 15 points');
    while (VB.score(s3).us < 15) VB.recordPoint(m, 'us');
    eq(VB.setOverWinner(m, s3), 'us', '15-0 in the deciding set');
    VB.finishSet(m);
    eq([m.finished, VB.matchResult(m)], [true, 'us'], 'match won 2-1');
    VB.reopenLastSet(m);
    eq([m.finished, !!VB.activeSet(m)], [false, true], 'reopen the last set');
    VB.finishSet(m);

    eq(VB.removePlayerFromMatch(m, hugo), false, 'player with stats: cannot be removed');
    const extra = VB.addPlayer(m, 'Inès');
    eq(VB.removePlayerFromMatch(m, extra.id), true, 'player without stats: removed from the match');
    ok(VB.store.state.roster.some((r) => r.id === extra.id), 'they stay in the roster');
    const saved = JSON.parse(localStorage.getItem('vbstats.test'));
    eq([saved.version, saved.matches[0].sets.length], [2, 3], 'saved to localStorage');

    // ------------------------------------------------ 6. Migration of version 1 data 
    const v1 = {
      version: 1,
      roster: [{ id: 'a', name: 'Tom', gender: 'H' }],
      matches: [{
        id: 'old', players: [{ id: 'a', name: 'Tom', gender: 'H' }, { id: 'b', name: 'Léa', gender: 'F' }],
        lineup: { passeur: 'a', r4: 'b', pointu: null, libero: null },
        sets: [{ lineup: { passeur: 'a', r4: null, pointu: 'b', libero: null }, events: [{ kind: 'stat', playerId: 'a', action: 'pas.good' }, { kind: 'stat', playerId: 'b', action: 'att.kill', assistBy: 'a' }] }],
      }],
      prefs: { teamName: 'Nous', lastLineup: { passeur: 'a', r4: null, pointu: null, libero: 'b' } },
    };
    VB.migrateState(v1);
    const om = v1.matches[0];
    eq([v1.version, v1.roster[0].gender, om.players.map((p) => p.gender)], [2, 'M', ['M', 'F']], 'migration: version and gender');
    eq([om.lineup, om.sets[0].lineup.opposite, v1.prefs.lastLineup.libero], [{ setter: 'a', outside: 'b', opposite: null, libero: null }, 'b', 'b'], 'migration: positions');
    eq(om.sets[0].events.map((e) => e.action), ['set.good', 'att.kill'], 'migration: setting actions');
    eq(VB.computeStats(om).rows.find((r) => r.id === 'a').c.set, { assist: 1, good: 1, bad: 0, err: 0 }, 'migration: stats readable');

    // ------------------------------------------------ 7. UI: lineup
    const m2 = VB.createMatch();
    eq(m2.players.map((p) => p.name), ['Tom', 'Léa', 'Max', 'Zoé', 'Hugo'], 'new match: players from the previous match');
    m2.lineup = VB.emptyLineup();
    show(m2, 'lineup');
    const tokenOf = (id) => $(`.token[data-pid="${id}"]`);
    const slotOf = (role) => $(`.slot[data-drop="${role}"]`);
    drag(tokenOf(tom), slotOf('setter'));
    eq(m2.lineup.setter, tom, 'drag and drop Tom → Setter');
    drag(tokenOf(lea), slotOf('outside'));
    drag(tokenOf(max), slotOf('opposite'));
    drag(tokenOf(zoe), slotOf('libero'));
    eq(VB.lineupComplete(m2.lineup), true, 'lineup completed by drag and drop');
    drag(tokenOf(hugo), slotOf('opposite'));
    eq([m2.lineup.opposite, VB.roleOf(m2.lineup, max)], [hugo, null], 'drag from the bench onto an occupied position');
    drag(tokenOf(hugo), $('.bench'));
    eq(m2.lineup.opposite, null, 'drag a player to the bench');
    tap(tokenOf(max));
    ok(tokenOf(max).classList.contains('selected'), 'tapping a player selects them');
    slotOf('opposite').click();
    eq(m2.lineup.opposite, max, 'tap a player then a position');
    const startBtn = $$('.lineup-foot .btn-primary').pop();
    ok(startBtn && !startBtn.disabled && /Start set 1/.test(startBtn.textContent), '“Start set 1” button enabled');
    startBtn.click();
    ok(!!VB.activeSet(m2), 'set started from the lineup');

    // ------------------------------------------------ 8. UI: recording
    show(m2, 'live');
    const scoreUs = () => $('.team-panel.us .score').textContent;
    const scoreThem = () => $('.team-panel.them .score').textContent;
    $('.pc.outside').click();
    ok(!!lastSheet(), 'the action sheet opens');
    lastSheet().querySelector('[data-action="srv.ace"]').click();
    eq(scoreUs(), '1', 'Ace from the UI: +1 us');
    $('.pc.opposite').click();
    lastSheet().querySelector('[data-action="att.kill"]').click();
    const sh = lastSheet();
    ok(!!(sh && sh.querySelector('.assist-grid')), 'assist choice offered');
    eq(sh.querySelector('.assist-btn').dataset.pid, tom, 'the setter is offered first');
    sh.querySelector('.assist-btn').click();
    const lastEv = VB.activeSet(m2).events.slice(-1)[0];
    eq([lastEv.action, lastEv.assistBy, scoreUs()], ['att.kill', tom, '2'], 'attack + assist recorded');
    $('.team-panel.them').click();
    eq(scoreThem(), '1', 'tap the opponent score: +1 opponent');
    $('.undo-btn').click();
    eq(scoreThem(), '0', 'Undo button');
    ok(/Max/.test($('.pc.opposite').textContent) && /1 pt/.test($('.pc.opposite').textContent), 'player card: set points');

    while (VB.score(VB.activeSet(m2)).us < 24) VB.recordPoint(m2, 'us');
    VB.render();
    $('.team-panel.us').click();
    const dlg = $('.dialog.open');
    ok(!!dlg && /End set 1/.test(dlg.textContent), 'end of set offered at 25-0');
    btnByText(dlg, 'Keep playing').click();
    await tick();
    ok(!!VB.activeSet(m2) && VB.activeSet(m2).noAutoEnd, '“Keep playing”: the set stays open');
    $('.undo-btn').click();
    ok(!VB.activeSet(m2).noAutoEnd, 'after undoing below the target score, the prompt is re-enabled');
    $('.team-panel.us').click();
    const dlg2 = $$('.dialog.open').pop();
    btnByText(dlg2, 'End the set').click();
    await tick();
    eq([m2.sets[0].finished, VB.setsWon(m2)], [true, { us: 1, them: 0 }], 'set confirmed from the dialog');

    // ------------------------------------------------ 9. UI: stats, players, home
    show(m2, 'stats');
    ok($$('.stats-table tbody tr').length >= 3, 'stats table displayed');
    const ratingRows = $$('.ratings .rating-row');
    const ratingValues = ratingRows.map((r) => Number(r.querySelector('.rating-val').textContent));
    ok(ratingRows.length >= 3 && ratingValues.every((v, i) => i === 0 || v <= ratingValues[i - 1]), `ratings card sorted: ${ratingValues.join(', ')}`);
    ok(!!ratingRows[0].querySelector('.mvp'), 'MVP on the best rated player');
    $('.chip[data-tab="att"]').click();
    ok(/Kill %/.test($('.stats-table thead').textContent), 'Attack tab');
    $('.stats-table th[data-col="kill"]').click();
    ok(!!$('.stats-table th.sorted[data-col="kill"]'), 'sort by column');

    show(m2, 'players');
    $('#add-player').value = 'Nina';
    btnByText($('.player-row.add'), 'Add').click();
    ok(m2.players.some((p) => p.name === 'Nina') && VB.store.state.roster.some((p) => p.name === 'Nina'), 'add a player from the UI');
    const genderBtn = $('.player-row .gender');
    genderBtn.click();
    eq([m2.players[0].gender, genderBtn.textContent], ['M', 'M'], 'gender toggle stores M');

    VB.route = { name: 'home' };
    VB.render();
    eq($$('.match-card').length, 2, 'home: 2 matches listed');

    // ------------------------------------------------ 10. UI: language setting
    $('#settings-btn').click();
    btnByText(lastSheet(), 'Français').click();
    eq([VB.i18n.lang, document.documentElement.lang, localStorage.getItem('vbstats.test.lang')], ['fr', 'fr', 'fr'], 'language switched to French and remembered');
    ok(/Nouveau match/.test($('#view').textContent) && /Paramètres/.test(lastSheet().textContent), 'home and settings re-rendered in French');
    show(m2, 'players');
    eq($('.player-row .gender').textContent, 'H', 'gender shown as H in French');
    ok(/Joueurs/.test($('#tabbar').textContent), 'tabs in French');
    show(m2, 'stats');
    $('.chip[data-tab="rec"]').click();
    ok(/Note \/3/.test($('.stats-table thead').textContent), 'stats columns in French');
    VB.ui.closeSheets();
    VB.i18n.setLang('en');

    // ------------------------------------------------ 11. Demo
    VB.store.reset();
    VB.seedDemo();
    const dm = VB.store.state.matches;
    ok(dm.length === 2 && dm[1].finished && !!VB.activeSet(dm[0]), 'demo: one finished match + one in progress');
  } catch (e) {
    fail++;
    out.push('ERROR ' + (e && e.stack ? e.stack : e));
  }

  const res = document.getElementById('results');
  res.textContent = out.join('\n');
  res.hidden = false;
  res.style.cssText = 'position:fixed;inset:0;z-index:999;margin:0;padding:16px;overflow:auto;background:#fff;color:#000;font:13px/1.5 monospace;white-space:pre-wrap';
  document.title = `${fail ? 'FAIL' : 'PASS'} ${pass}/${pass + fail}`;
})();
