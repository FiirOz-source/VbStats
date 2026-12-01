/* Internationalization: language choice, translation lookup, plurals
 * Strings live in js/locales/<lang>.js. The language is a device setting, stored
 * separately from match data so that demo mode and real data share it. */
(function () {
  'use strict';
  const VB = (window.VB = window.VB || {});
  const cfg = window.VB_CONFIG || {};
  const LANG_KEY = cfg.langKey || 'vbstats.lang';

  VB.LANGUAGES = [
    { code: 'en', name: 'English' },
    { code: 'fr', name: 'Français' },
  ];
  VB.locales = VB.locales || {};

  const isSupported = (lang) => VB.LANGUAGES.some((l) => l.code === lang);

  /** First supported language in the browser preferences, English otherwise */
  function detectLang() {
    const prefs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ''];
    for (const p of prefs) {
      const code = String(p).slice(0, 2).toLowerCase();
      if (isSupported(code)) return code;
    }
    return 'en';
  }

  function storedLang() {
    try {
      return localStorage.getItem(LANG_KEY);
    } catch (e) {
      return null;
    }
  }

  const i18n = (VB.i18n = {
    lang: isSupported(storedLang()) ? storedLang() : detectLang(),
    setLang(lang) {
      if (!isSupported(lang)) return;
      this.lang = lang;
      try { localStorage.setItem(LANG_KEY, lang); } catch (e) { /* private mode: keep it for this session */ }
      document.documentElement.lang = lang;
    },
  });
  document.documentElement.lang = i18n.lang;

  function lookup(lang, key) {
    let v = VB.locales[lang];
    for (const part of key.split('.')) {
      if (v == null) return undefined;
      v = v[part];
    }
    return v;
  }

  // French uses the singular for 0 and 1, English only for 1.
  const isSingular = (lang, n) => (lang === 'fr' ? Math.abs(n) < 2 : n === 1);

  VB.t = function (key, params) {
    let v = lookup(i18n.lang, key);
    if (v === undefined) v = lookup('en', key);
    if (v && typeof v === 'object' && 'other' in v) v = params && isSingular(i18n.lang, params.n) ? v.one : v.other;
    if (typeof v !== 'string') return key;
    return params ? v.replace(/\{(\w+)\}/g, (m, k) => (k in params ? String(params[k]) : m)) : v;
  };
})();
