/* Core: constants, storage, match logic */
(function () {
  'use strict';
  const VB = (window.VB = window.VB || {});
  const cfg = window.VB_CONFIG || {};
  const params = new URLSearchParams(location.search);
  const t = (key, p) => VB.t(key, p);

  VB.params = params;
  VB.isDemo = params.has('demo');
  VB.views = VB.views || {};
  const STORAGE_KEY = cfg.storageKey || (VB.isDemo ? 'vbstats.demo' : 'vbstats.v1');
  const STATE_VERSION = 2;

  // ---------------------------------------------------------------- Positions
  VB.ROLE_KEYS = ['setter', 'outside', 'opposite', 'libero'];
  VB.roleLabel = (k) => (k ? t('role.' + k) : '');
  VB.roleShort = (k) => t('roleShort.' + k);

  // ---------------------------------------------------------------- Actions
  VB.CATEGORIES = [
    { key: 'srv', actions: [
      { key: 'ace', point: 'us', tone: 'great' },
      { key: 'in', tone: 'ok' },
      { key: 'err', point: 'them', tone: 'bad' },
    ] },
    { key: 'rec', actions: [
      { key: 'r3', tone: 'great' },
      { key: 'r2', tone: 'good' },
      { key: 'r1', tone: 'meh' },
      { key: 'r0', point: 'them', tone: 'bad' },
    ] },
    { key: 'set', actions: [
      { key: 'good', tone: 'good' },
      { key: 'bad', tone: 'meh' },
      { key: 'err', point: 'them', tone: 'bad' },
    ] },
    { key: 'att', actions: [
      { key: 'kill', point: 'us', tone: 'great', askAssist: true },
      { key: 'in', tone: 'ok' },
      { key: 'blk', point: 'them', tone: 'bad' },
      { key: 'err', point: 'them', tone: 'bad' },
    ] },
    { key: 'blk', actions: [
      { key: 'pt', point: 'us', tone: 'great' },
      { key: 'touch', tone: 'ok' },
      { key: 'err', point: 'them', tone: 'bad' },
    ] },
    { key: 'def', actions: [
      { key: 'ok', tone: 'good' },
      { key: 'err', point: 'them', tone: 'bad' },
    ] },
    { key: 'oth', actions: [
      { key: 'err', point: 'them', tone: 'bad' },
    ] },
  ];
  VB.ACTIONS = {};
  VB.CATEGORIES.forEach((cat) => cat.actions.forEach((a) => {
    const id = cat.key + '.' + a.key;
    VB.ACTIONS[id] = Object.assign({ id, cat: cat.key, point: null }, a);
  }));
  VB.categoryLabel = (cat) => t('category.' + cat);
  VB.actionLabel = (id) => t('action.' + id);

  // ---------------------------------------------------------------- Utilities
  VB.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  VB.initials = function (name) {
    const parts = String(name || '?').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    if (parts.length === 1) return parts[0][0].toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  VB.formatDate = (ts) => new Date(ts).toLocaleDateString(VB.i18n.lang, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

  /** Gender is stored as 'M' / 'F' / '' and displayed in the current language. */
  VB.genderLabel = (g) => (g ? t('gender.' + g) : '–');

  // ---------------------------------------------------------------- Data migration
  const V1_ROLES = { passeur: 'setter', r4: 'outside', pointu: 'opposite', libero: 'libero' };

  VB.migrateState = function (s) {
    if (!s || (s.version || 1) >= STATE_VERSION) return s;
    const lineup = (l) => {
      if (!l) return l;
      const out = {};
      for (const k in V1_ROLES) out[V1_ROLES[k]] = l[k] || null;
      return out;
    };
    const player = (p) => { if (p.gender === 'H') p.gender = 'M'; };
    (s.roster || []).forEach(player);
    (s.matches || []).forEach((m) => {
      (m.players || []).forEach(player);
      m.lineup = lineup(m.lineup);
      (m.sets || []).forEach((set) => {
        set.lineup = lineup(set.lineup);
        (set.events || []).forEach((e) => { if (e.action) e.action = e.action.replace(/^pas\./, 'set.'); });
      });
    });
    if (s.prefs) s.prefs.lastLineup = lineup(s.prefs.lastLineup);
    s.version = STATE_VERSION;
    return s;
  };

  // ---------------------------------------------------------------- Storage
  function blankState() {
    return { version: STATE_VERSION, roster: [], matches: [], prefs: { teamName: '', format: null, lastLineup: null } };
  }

  VB.store = {
    key: STORAGE_KEY,
    state: blankState(),
    load() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        const s = raw && JSON.parse(raw);
        if (s && Array.isArray(s.matches)) {
          const outdated = (s.version || 1) < STATE_VERSION;
          VB.migrateState(s);
          this.state = Object.assign(blankState(), s);
          this.state.prefs = Object.assign(blankState().prefs, s.prefs || {});
          if (outdated) this.save();
        }
      } catch (e) {
        console.warn('Could not load saved data', e);
      }
      return this.state;
    },
    save() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
      } catch (e) {
        console.warn('Could not save data', e);
        if (VB.ui && VB.ui.toast) VB.ui.toast(t('defaults.saveFailed'));
      }
    },
    reset() {
      this.state = blankState();
      this.save();
    },
  };
  const save = () => VB.store.save();

  // ---------------------------------------------------------------- Players / roster
  VB.getPlayer = (m, id) => m.players.find((p) => p.id === id) || null;
  VB.playerName = (m, id) => {
    const p = VB.getPlayer(m, id) || VB.store.state.roster.find((r) => r.id === id);
    return p ? p.name : t('defaults.deletedPlayer');
  };

  VB.syncRosterPlayer = function (p) {
    const r = VB.store.state.roster.find((x) => x.id === p.id);
    if (r) { r.name = p.name; r.gender = p.gender; }
    else VB.store.state.roster.push({ id: p.id, name: p.name, gender: p.gender || '' });
  };

  VB.addPlayer = function (m, name, gender) {
    const p = { id: VB.uid(), name: String(name).trim() || t('defaults.player'), gender: gender || '' };
    m.players.push(p);
    VB.syncRosterPlayer(p);
    save();
    return p;
  };

  VB.addRosterPlayerToMatch = function (m, id) {
    const r = VB.store.state.roster.find((x) => x.id === id);
    if (!r || VB.getPlayer(m, id)) return null;
    const p = { id: r.id, name: r.name, gender: r.gender || '' };
    m.players.push(p);
    save();
    return p;
  };

  VB.playerHasEvents = (m, id) => m.sets.some((s) => s.events.some((e) => e.playerId === id || e.assistBy === id));

  VB.removePlayerFromMatch = function (m, id) {
    if (VB.playerHasEvents(m, id)) return false;
    m.players = m.players.filter((p) => p.id !== id);
    VB.placePlayer(m.lineup, id, 'bench');
    save();
    return true;
  };

  VB.deleteFromRoster = function (id) {
    const st = VB.store.state;
    st.roster = st.roster.filter((r) => r.id !== id);
    save();
  };

  // ---------------------------------------------------------------- Lineup
  VB.emptyLineup = () => ({ setter: null, outside: null, opposite: null, libero: null });
  VB.roleOf = (lineup, pid) => VB.ROLE_KEYS.find((k) => lineup[k] === pid) || null;
  VB.lineupComplete = (lineup) => VB.ROLE_KEYS.every((k) => !!lineup[k]);

  VB.placePlayer = function (lineup, pid, target) {
    const from = VB.roleOf(lineup, pid);
    if (target === 'bench') {
      if (from) lineup[from] = null;
      return;
    }
    if (from === target) return;
    const occupant = lineup[target];
    lineup[target] = pid;
    if (from) lineup[from] = occupant || null;
  };

  // ---------------------------------------------------------------- Match
  VB.DEFAULT_FORMAT = { pointsPerSet: 25, lastSetPoints: 15, setsToWin: 2 };

  VB.createMatch = function () {
    const st = VB.store.state;
    const last = st.matches[0];
    const rosterIds = new Set(st.roster.map((r) => r.id));
    const baseIds = last ? last.players.map((p) => p.id).filter((id) => rosterIds.has(id)) : st.roster.map((r) => r.id);
    const players = baseIds.map((id) => {
      const r = st.roster.find((x) => x.id === id);
      return { id: r.id, name: r.name, gender: r.gender || '' };
    });
    const lineup = VB.emptyLineup();
    const prev = st.prefs.lastLineup;
    if (prev) VB.ROLE_KEYS.forEach((k) => { if (prev[k] && baseIds.includes(prev[k])) lineup[k] = prev[k]; });

    const m = {
      id: VB.uid(),
      createdAt: Date.now(),
      teamName: st.prefs.teamName || t('defaults.team'),
      opponentName: t('defaults.opponent'),
      format: Object.assign({}, VB.DEFAULT_FORMAT, st.prefs.format || {}),
      players,
      lineup,
      nextFirstServe: 'us',
      sets: [],
      finished: false,
    };
    st.matches.unshift(m);
    save();
    return m;
  };

  VB.getMatch = (id) => VB.store.state.matches.find((m) => m.id === id) || null;
  VB.deleteMatch = function (id) {
    VB.store.state.matches = VB.store.state.matches.filter((m) => m.id !== id);
    save();
  };

  VB.lastSet = (m) => m.sets[m.sets.length - 1] || null;
  VB.activeSet = (m) => {
    const s = VB.lastSet(m);
    return s && !s.finished ? s : null;
  };

  VB.score = function (set) {
    let us = 0, them = 0;
    for (const e of set.events) {
      if (e.point === 'us') us++;
      else if (e.point === 'them') them++;
    }
    return { us, them };
  };

  VB.servingTeam = function (set) {
    for (let i = set.events.length - 1; i >= 0; i--) {
      if (set.events[i].point) return set.events[i].point;
    }
    return set.firstServe || 'us';
  };

  VB.setWinner = function (set) {
    const sc = VB.score(set);
    return sc.us > sc.them ? 'us' : sc.them > sc.us ? 'them' : null;
  };

  VB.isDecidingSet = (m, idx) => m.format.setsToWin > 0 && idx === m.format.setsToWin * 2 - 2;
  VB.setTarget = (m, idx) => (VB.isDecidingSet(m, idx) ? m.format.lastSetPoints : m.format.pointsPerSet);

  VB.setOverWinner = function (m, set) {
    const target = VB.setTarget(m, m.sets.indexOf(set));
    const sc = VB.score(set);
    if (sc.us >= target && sc.us - sc.them >= 2) return 'us';
    if (sc.them >= target && sc.them - sc.us >= 2) return 'them';
    return null;
  };

  VB.setsWon = function (m) {
    let us = 0, them = 0;
    m.sets.forEach((s) => {
      if (!s.finished) return;
      const w = VB.setWinner(s);
      if (w === 'us') us++;
      else if (w === 'them') them++;
    });
    return { us, them };
  };

  VB.matchWinner = function (m) {
    const n = m.format.setsToWin;
    if (!n) return null;
    const w = VB.setsWon(m);
    if (w.us >= n) return 'us';
    if (w.them >= n) return 'them';
    return null;
  };

  VB.matchResult = function (m) {
    const w = VB.setsWon(m);
    return w.us > w.them ? 'us' : w.them > w.us ? 'them' : null;
  };

  VB.matchStatus = function (m) {
    if (m.finished) {
      const r = VB.matchResult(m);
      if (r === 'us') return { label: t('status.win'), tone: 'win' };
      if (r === 'them') return { label: t('status.loss'), tone: 'loss' };
      return { label: t('status.finished'), tone: 'neutral' };
    }
    const act = VB.activeSet(m);
    if (act) return { label: t('status.setInProgress', { n: act.number }), tone: 'live' };
    if (!m.sets.length) return { label: t('status.notStarted'), tone: 'neutral' };
    return { label: t('status.beforeSet', { n: m.sets.length + 1 }), tone: 'live' };
  };

  VB.startSet = function (m, firstServe) {
    if (VB.activeSet(m) || m.finished) return null;
    const set = {
      number: m.sets.length + 1,
      startedAt: Date.now(),
      firstServe: firstServe || m.nextFirstServe || 'us',
      lineup: Object.assign({}, m.lineup),
      events: [],
      finished: false,
    };
    m.sets.push(set);
    VB.store.state.prefs.lastLineup = Object.assign({}, m.lineup);
    save();
    return set;
  };

  VB.addEvent = function (m, ev) {
    const s = VB.activeSet(m);
    if (!s) return null;
    ev.id = VB.uid();
    ev.t = Date.now();
    s.events.push(ev);
    save();
    return ev;
  };

  VB.recordStat = function (m, playerId, actionId) {
    const a = VB.ACTIONS[actionId];
    if (!a) throw new Error('Unknown action: ' + actionId);
    return VB.addEvent(m, { kind: 'stat', playerId, action: actionId, point: a.point || null });
  };

  VB.recordPoint = (m, team) => VB.addEvent(m, { kind: 'point', point: team });

  VB.setAssist = function (m, ev, pid) {
    if (pid) ev.assistBy = pid;
    else delete ev.assistBy;
    save();
  };

  VB.undo = function (m) {
    const s = VB.activeSet(m);
    if (!s || !s.events.length) return null;
    const e = s.events.pop();
    save();
    return e;
  };

  VB.deleteEvent = function (m, set, evId) {
    const i = set.events.findIndex((e) => e.id === evId);
    if (i < 0) return null;
    const [e] = set.events.splice(i, 1);
    save();
    return e;
  };

  VB.refreshAutoEnd = function (m) {
    const s = VB.activeSet(m);
    if (s && s.noAutoEnd && !VB.setOverWinner(m, s)) {
      s.noAutoEnd = false;
      save();
    }
  };

  VB.finishSet = function (m) {
    const s = VB.activeSet(m);
    if (!s) return null;
    s.finished = true;
    s.endedAt = Date.now();
    delete s.noAutoEnd;
    m.nextFirstServe = s.firstServe === 'us' ? 'them' : 'us';
    if (VB.matchWinner(m)) m.finished = true;
    save();
    return s;
  };

  VB.reopenLastSet = function (m) {
    const s = VB.lastSet(m);
    if (!s) return null;
    s.finished = false;
    delete s.endedAt;
    s.noAutoEnd = true;
    m.finished = false;
    m.nextFirstServe = s.firstServe;
    save();
    return s;
  };

  VB.finishMatch = function (m) {
    const s = VB.activeSet(m);
    if (s) {
      if (s.events.length) { s.finished = true; s.endedAt = Date.now(); delete s.noAutoEnd; }
      else m.sets.pop();
    }
    m.finished = true;
    save();
  };

  // ---------------------------------------------------------------- Labels
  VB.eventLabel = function (m, e) {
    if (e.kind === 'point') return t(e.point === 'us' ? 'event.pointUs' : 'event.pointThem');
    const a = VB.ACTIONS[e.action];
    const player = VB.playerName(m, e.playerId);
    let s = a
      ? t('event.stat', { player, category: VB.categoryLabel(a.cat), action: VB.actionLabel(a.id).toLowerCase() })
      : `${player} · ${e.action}`;
    if (e.assistBy) s += t('event.assist', { name: VB.playerName(m, e.assistBy) });
    return s;
  };
})();
