/* Demo data */
(function () {
  'use strict';
  const VB = window.VB;
  const t = (key, p) => VB.t(key, p);

  VB.seedDemo = function () {
    let seed = 7;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    const pick = (arr) => arr[Math.floor(rnd() * arr.length)];

    const st = VB.store.state;
    st.prefs.teamName = t('demo.team');
    st.roster = [['Tom', 'M'], ['Léa', 'F'], ['Max', 'M'], ['Zoé', 'F'], ['Hugo', 'M'], ['Inès', 'F']]
      .map(([name, gender]) => ({ id: VB.uid(), name, gender }));

    /** Simulates a plausible rally with the current lineup. */
    function rally(m) {
      const set = VB.activeSet(m);
      const L = m.lineup;
      const ids = VB.ROLE_KEYS.map((k) => L[k]);
      const attackers = [L.outside, L.outside, L.opposite, L.opposite, L.libero];
      if (VB.servingTeam(set) === 'us') {
        const server = pick(ids);
        const r = rnd();
        if (r < 0.08) return VB.recordStat(m, server, 'srv.ace');
        if (r < 0.17) return VB.recordStat(m, server, 'srv.err');
        VB.recordStat(m, server, 'srv.in');
        const d = rnd();
        if (d < 0.2) return VB.recordPoint(m, 'them');
        if (d < 0.3) return VB.recordStat(m, pick(ids), 'def.err');
        if (d < 0.38) return VB.recordPoint(m, 'us');
        if (d < 0.44) return VB.recordStat(m, pick([L.setter, L.opposite, L.outside]), 'blk.pt');
        VB.recordStat(m, pick(ids), 'def.ok');
      } else {
        if (rnd() < 0.1) return VB.recordPoint(m, 'us'); // opponent service error
        const receiver = pick([L.libero, L.libero, L.outside, L.opposite]);
        const q = rnd();
        if (q < 0.09) return VB.recordStat(m, receiver, 'rec.r0');
        VB.recordStat(m, receiver, q < 0.35 ? 'rec.r3' : q < 0.75 ? 'rec.r2' : 'rec.r1');
      }
      for (let i = 0; i < 3; i++) {
        const attacker = pick(attackers);
        const s = rnd();
        if (s < 0.04) return VB.recordStat(m, L.setter, 'set.err');
        const a = rnd();
        if (a < 0.45) {
          const ev = VB.recordStat(m, attacker, 'att.kill');
          if (rnd() < 0.85 && attacker !== L.setter) VB.setAssist(m, ev, L.setter);
          return ev;
        }
        VB.recordStat(m, L.setter, s < 0.2 ? 'set.bad' : 'set.good');
        if (a < 0.55) return VB.recordStat(m, attacker, 'att.err');
        if (a < 0.62) return VB.recordStat(m, attacker, 'att.blk');
        VB.recordStat(m, attacker, 'att.in');
        const d = rnd();
        if (d < 0.3) return VB.recordPoint(m, 'them');
        if (d < 0.45) return VB.recordStat(m, pick(ids), 'def.err');
        if (d < 0.52) return VB.recordPoint(m, 'us');
        if (d < 0.56) return VB.recordStat(m, pick(ids), 'oth.err');
        VB.recordStat(m, pick(ids), 'def.ok');
      }
      return VB.recordPoint(m, rnd() < 0.5 ? 'us' : 'them');
    }

    function playSet(m, firstServe, maxRallies) {
      const set = VB.startSet(m, firstServe);
      for (let i = 0; i < (maxRallies || 200); i++) {
        rally(m);
        if (VB.setOverWinner(m, set)) { VB.finishSet(m); return; }
      }
    }

    const p = (m, name) => m.players.find((x) => x.name === name).id;

    // Match 1 (a week ago), finished
    const m1 = VB.createMatch();
    m1.opponentName = t('demo.opponent1');
    m1.createdAt = Date.now() - 7 * 864e5;
    m1.lineup = { setter: p(m1, 'Tom'), outside: p(m1, 'Léa'), opposite: p(m1, 'Max'), libero: p(m1, 'Zoé') };
    playSet(m1, 'us');
    playSet(m1, 'them');
    if (!m1.finished) playSet(m1, 'us');
    if (!m1.finished) VB.finishMatch(m1);

    // Match 2 (today), set 2 in progress
    const m2 = VB.createMatch();
    m2.opponentName = t('demo.opponent2');
    m2.lineup = { setter: p(m2, 'Tom'), outside: p(m2, 'Léa'), opposite: p(m2, 'Hugo'), libero: p(m2, 'Zoé') };
    playSet(m2, 'us');
    m2.lineup = { setter: p(m2, 'Tom'), outside: p(m2, 'Inès'), opposite: p(m2, 'Max'), libero: p(m2, 'Zoé') };
    if (!m2.finished) playSet(m2, m2.nextFirstServe, 26);

    st.matches.sort((a, b) => b.createdAt - a.createdAt);
    VB.store.save();
  };
})();
