/* Statistics computed from a match's events. */
(function () {
  'use strict';
  const VB = window.VB;

  const zero = () => ({
    srv: { ace: 0, in: 0, err: 0 },
    rec: { r3: 0, r2: 0, r1: 0, r0: 0 },
    set: { assist: 0, good: 0, bad: 0, err: 0 },
    att: { kill: 0, in: 0, blk: 0, err: 0 },
    blk: { pt: 0, touch: 0, err: 0 },
    def: { ok: 0, err: 0 },
    oth: { err: 0 },
  });

  function addInto(target, src) {
    for (const cat in src) for (const k in src[cat]) target[cat][k] += src[cat][k];
  }

  const ratio = (a, b) => (b ? a / b : null);

  function derive(c) {
    const srvTot = c.srv.ace + c.srv.in + c.srv.err;
    const recTot = c.rec.r3 + c.rec.r2 + c.rec.r1 + c.rec.r0;
    const attTot = c.att.kill + c.att.in + c.att.blk + c.att.err;
    const setTot = c.set.assist + c.set.good + c.set.bad + c.set.err;
    const blkTot = c.blk.pt + c.blk.touch + c.blk.err;
    const defTot = c.def.ok + c.def.err;
    const points = c.srv.ace + c.att.kill + c.blk.pt;
    const lost = c.srv.err + c.rec.r0 + c.set.err + c.att.blk + c.att.err + c.blk.err + c.def.err + c.oth.err;
    return {
      srvTot,
      srvPct: ratio(c.srv.ace + c.srv.in, srvTot),
      acePct: ratio(c.srv.ace, srvTot),
      recTot,
      recPos: ratio(c.rec.r3 + c.rec.r2, recTot),
      recPerf: ratio(c.rec.r3, recTot),
      recAvg: recTot ? (3 * c.rec.r3 + 2 * c.rec.r2 + c.rec.r1) / recTot : null,
      attTot,
      killPct: ratio(c.att.kill, attTot),
      attEff: ratio(c.att.kill - c.att.blk - c.att.err, attTot),
      setTot,
      setPct: ratio(c.set.assist + c.set.good, setTot),
      blkTot,
      defTot,
      defPct: ratio(c.def.ok, defTot),
      points,
      lost,
      plusMinus: points - lost,
      actions: srvTot + recTot + attTot + setTot + blkTot + defTot + c.oth.err,
    };
  }

  /**
   * @param m       match
   * @param setIdx  set index (0-based), or null for the whole match
   * @returns { rows:[{id,name,c,d}], total:{...}, team:{usActions, usOppErrors, themOurErrors, themOppPlay} }
   */
  VB.computeStats = function (m, setIdx) {
    const sets = setIdx == null ? m.sets : [m.sets[setIdx]].filter(Boolean);
    const byPlayer = new Map();
    m.players.forEach((p) => byPlayer.set(p.id, zero()));
    const get = (pid) => {
      if (!byPlayer.has(pid)) byPlayer.set(pid, zero());
      return byPlayer.get(pid);
    };
    const team = { usActions: 0, usOppErrors: 0, themOurErrors: 0, themOppPlay: 0 };

    for (const s of sets) {
      for (const e of s.events) {
        if (e.kind === 'stat') {
          const [cat, key] = e.action.split('.');
          const c = get(e.playerId);
          if (c[cat] && key in c[cat]) c[cat][key]++;
          if (e.assistBy) get(e.assistBy).set.assist++;
          if (e.point === 'us') team.usActions++;
          else if (e.point === 'them') team.themOurErrors++;
        } else if (e.kind === 'point') {
          if (e.point === 'us') team.usOppErrors++;
          else if (e.point === 'them') team.themOppPlay++;
        }
      }
    }

    const rows = [];
    byPlayer.forEach((c, id) => rows.push({ id, name: VB.playerName(m, id), c, d: derive(c) }));
    const total = zero();
    rows.forEach((r) => addInto(total, r.c));
    return { rows, total: { id: '_team', name: VB.t('stats.team'), c: total, d: derive(total) }, team };
  };

  VB.deriveStats = derive;
})();
