/* UI primitives: element creation, icons, toast, sheets, dialogs */
(function () {
  'use strict';
  const VB = window.VB;
  const ui = (VB.ui = {});
  const t = (key, p) => VB.t(key, p);

  const PROP_KEYS = new Set(['value', 'checked', 'selected']);

  function appendKids(el, kids) {
    for (const c of kids) {
      if (c == null || c === false) continue;
      if (Array.isArray(c)) appendKids(el, c);
      else el.append(c instanceof Node ? c : document.createTextNode(String(c)));
    }
  }

  function h(tag, props, ...children) {
    const el = document.createElement(tag);
    if (props) {
      for (const k in props) {
        const v = props[k];
        if (v == null || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
        else if (k === 'html') el.innerHTML = v;
        else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
        else if (PROP_KEYS.has(k)) el[k] = v;
        else el.setAttribute(k, v === true ? '' : v);
      }
    }
    appendKids(el, children);
    return el;
  }
  ui.h = h;

  // ---------------------------------------------------------------- Icons
  const ICONS = {
    back: '<path d="M15 18l-6-6 6-6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>',
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c2 .7 3.2 2.5 3.6 5.2"/>',
    court: '<rect x="4" y="3" width="16" height="18" rx="1.5"/><path d="M4 12h16" stroke-width="3"/><path d="M4 8.5h16M4 15.5h16" stroke-dasharray="2 2"/>',
    score: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M12 8v8"/><path d="M6.5 10l1.5-1v7M15.5 9h3l-3 7"/>',
    chart: '<path d="M4 20V11M10 20V5M16 20v-6M21 20H3"/>',
    history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
    share: '<path d="M12 15V3M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>',
    ball: '<circle cx="12" cy="12" r="9"/><path d="M12 3c2.6 2.8 3.2 6 2 9M14 12c-2.9.8-6.5.4-9.6-2.2M14 12c1.7 2.9 4.4 4.7 6.6 4.9"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
    play: '<path d="M7 4.5v15l12-7.5z"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5"/><path d="M5 21h14"/>',
    upload: '<path d="M12 21V9M7 14l5-5 5 5"/><path d="M5 3h14"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    swap: '<path d="M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  };
  ui.icon = (name, cls) => h('span', {
    class: 'ico' + (cls ? ' ' + cls : ''),
    'aria-hidden': 'true',
    html: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ''}</svg>`,
  });

  // ---------------------------------------------------------------- Toast
  let toastTimer = null;
  ui.toast = function (msg, opts = {}) {
    let t = document.getElementById('toast');
    if (!t) {
      t = h('div', { id: 'toast', class: 'toast', role: 'status' });
      document.body.append(t);
    }
    const hide = () => t.classList.remove('show');
    t.replaceChildren(h('span', { class: 'toast-msg' }, msg));
    if (opts.action) {
      t.append(h('button', { class: 'toast-action', onclick: () => { hide(); opts.action.onClick(); } }, opts.action.label));
    }
    t.className = 'toast show' + (opts.tone ? ' toast-' + opts.tone : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hide, opts.duration || 2600);
  };

  // ---------------------------------------------------------------- Bottom sheet
  const openSheets = new Set();

  ui.sheet = function (build, opts = {}) {
    const root = document.getElementById('overlays');
    const backdrop = h('div', { class: 'backdrop' });
    const panel = h('div', { class: 'sheet' + (opts.class ? ' ' + opts.class : ''), role: 'dialog', 'aria-modal': 'true' });
    let closed = false;
    const api = {
      panel,
      onClose: opts.onClose || null,
      close() {
        if (closed) return;
        closed = true;
        openSheets.delete(api);
        backdrop.classList.remove('open');
        panel.classList.remove('open');
        setTimeout(() => { backdrop.remove(); panel.remove(); }, 260);
        if (api.onClose) api.onClose();
      },
      setContent(node) {
        panel.replaceChildren(h('div', { class: 'sheet-grip' }), node);
      },
    };
    backdrop.addEventListener('click', () => api.close());
    api.setContent(build(() => api.close(), api));
    root.append(backdrop, panel);
    openSheets.add(api);
    panel.getBoundingClientRect();
    backdrop.classList.add('open');
    panel.classList.add('open');
    return api;
  };

  ui.closeSheets = () => Array.from(openSheets).forEach((s) => s.close());

  ui.sheetHead = (title, sub, close) => h('div', { class: 'sheet-head' },
    h('div', { class: 'sheet-head-text' }, h('div', { class: 'sheet-title' }, title), sub ? h('div', { class: 'sheet-sub' }, sub) : null),
    close ? h('button', { class: 'icon-btn', 'aria-label': t('common.close'), onclick: close }, ui.icon('x')) : null);

  // ---------------------------------------------------------------- Dialog
  ui.dialog = function ({ title, message, content, buttons, dismissable = true }) {
    return new Promise((resolve) => {
      const root = document.getElementById('overlays');
      const backdrop = h('div', { class: 'backdrop dialog-backdrop' });
      let done = false;
      const finish = (v) => {
        if (done) return;
        done = true;
        backdrop.classList.remove('open');
        box.classList.remove('open');
        setTimeout(() => { backdrop.remove(); box.remove(); }, 200);
        resolve(v);
      };
      const box = h('div', { class: 'dialog', role: 'alertdialog', 'aria-modal': 'true' },
        title ? h('h3', { class: 'dialog-title' }, title) : null,
        message ? h('p', { class: 'dialog-msg' }, message) : null,
        content || null,
        h('div', { class: 'dialog-btns' + (buttons.length > 2 ? ' stacked' : '') },
          buttons.map((b) => h('button', { class: 'btn ' + (b.class || 'btn-soft'), onclick: () => finish(b.value) }, b.label))));
      if (dismissable) backdrop.addEventListener('click', () => finish(undefined));
      root.append(backdrop, box);
      box.getBoundingClientRect();
      backdrop.classList.add('open');
      box.classList.add('open');
    });
  };

  ui.confirm = (title, message, okLabel = 'OK', danger = false) => ui.dialog({
    title,
    message,
    buttons: [
      { label: t('common.cancel'), value: false },
      { label: okLabel, value: true, class: danger ? 'btn-danger' : 'btn-primary' },
    ],
  });

  // ---------------------------------------------------------------- Small components
  ui.segmented = (options, current, onChange, cls) => h('div', { class: 'seg' + (cls ? ' ' + cls : ''), role: 'tablist' },
    options.map(([v, label]) => h('button', {
      class: v === current ? 'active' : '',
      role: 'tab',
      'aria-selected': v === current ? 'true' : 'false',
      onclick: () => { if (v !== current) onChange(v); },
    }, label)));

  ui.stepper = (value, min, max, onChange) => {
    const out = h('span', { class: 'stepper-val' }, String(value));
    let v = value;
    const set = (nv) => {
      nv = Math.max(min, Math.min(max, nv));
      if (nv === v) return;
      v = nv;
      out.textContent = String(v);
      onChange(v);
    };
    return h('div', { class: 'stepper' },
      h('button', { class: 'btn btn-soft', 'aria-label': t('common.decrease'), onclick: () => set(v - 1) }, '−'),
      out,
      h('button', { class: 'btn btn-soft', 'aria-label': t('common.increase'), onclick: () => set(v + 1) }, '+'));
  };
})();
