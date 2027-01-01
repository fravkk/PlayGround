/* RNGdle — shared state, helpers, chrome, audio, modal & share utilities. */
(function () {
  'use strict';

  const core = window.RNGdleCore;
  const catalog = window.RNGDLE_CATALOG;
  const social = window.RNGdleSocial;
  const A = (window.RNGdleApp = {});
  A.core = core; A.catalog = catalog; A.social = social;

  if (!core || !catalog || !social) {
    document.getElementById('app').innerHTML = '<div class="boot-loader"><span>Nie udało się wczytać gry. Odśwież stronę.</span></div>';
    A.broken = true;
    return;
  }

  const { BADGES, CATEGORIES, MAX, RARITY_LABELS } = core;
  const BADGE_COUNT = BADGES.length;
  const BADGE_MAP = {};
  BADGES.forEach((b) => { BADGE_MAP[b.id] = Object.assign({}, b, catalog.badges[b.id]); });
  const ROUTES = ['graj', 'ranking', 'kolekcja', 'zasady', 'ustawienia'];
  const STORAGE_KEY = 'rngdle.state.v1';
  const TOTAL = catalog.totalNumbers;
  const app = document.getElementById('app');
  const modalRoot = document.getElementById('modal-root');
  const toastRoot = document.getElementById('toast-root');
  const numberFmt = new Intl.NumberFormat('pl-PL');
  Object.assign(A, { BADGES, BADGE_COUNT, BADGE_MAP, CATEGORIES, MAX, TOTAL, RARITY_LABELS, ROUTES, STORAGE_KEY, app, modalRoot, toastRoot });

  // ---------------------------------------------------------------------------
  // Icons
  // ---------------------------------------------------------------------------
  const svg = (paths, extra = '') => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${paths}</svg>`;
  const ICONS = {
    arrowRight: svg('<path d="M5 12h14"></path><path d="m13 6 6 6-6 6"></path>'),
    arrowDown: svg('<path d="M12 5v14"></path><path d="m6 13 6 6 6-6"></path>'),
    share: svg('<circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><path d="m8.6 13.5 6.8 4"></path><path d="m15.4 6.5-6.8 4"></path>'),
    download: svg('<path d="M12 3v12"></path><path d="m7 11 5 5 5-5"></path><path d="M4 20h16"></path>'),
    trophy: svg('<path d="M8 21h8"></path><path d="M12 17v4"></path><path d="M7 4h10v5a5 5 0 0 1-10 0V4z"></path><path d="M7 6H4v1a3 3 0 0 0 3 3"></path><path d="M17 6h3v1a3 3 0 0 1-3 3"></path>'),
    moon: svg('<path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z"></path>'),
    sun: svg('<circle cx="12" cy="12" r="4"></circle><path d="M12 2v2"></path><path d="M12 20v2"></path><path d="m4.93 4.93 1.42 1.42"></path><path d="m17.66 17.66 1.41 1.41"></path><path d="M2 12h2"></path><path d="M20 12h2"></path><path d="m6.34 17.66-1.41 1.41"></path><path d="m19.07 4.93-1.41 1.42"></path>'),
    monitor: svg('<rect x="2" y="3" width="20" height="14" rx="2"></rect><path d="M8 21h8"></path><path d="M12 17v4"></path>'),
    clock: svg('<circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path>'),
    lock: svg('<rect x="4" y="10" width="16" height="11" rx="2"></rect><path d="M8 10V7a4 4 0 0 1 8 0v3"></path>'),
    spark: svg('<path d="m12 3 2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z"></path>'),
    close: svg('<path d="M6 6l12 12"></path><path d="M18 6 6 18"></path>'),
    check: svg('<path d="m5 12 4.5 4.5L19 7"></path>'),
    copy: svg('<rect x="9" y="9" width="11" height="11" rx="2"></rect><path d="M5 15V6a2 2 0 0 1 2-2h9"></path>'),
    chevron: svg('<path d="m9 6 6 6-6 6"></path>'),
    user: svg('<circle cx="12" cy="8" r="4"></circle><path d="M4 21a8 8 0 0 1 16 0"></path>'),
    trash: svg('<path d="M4 7h16"></path><path d="M9 7V4h6v3"></path><path d="m6 7 1 14h10l1-14"></path>'),
    edit: svg('<path d="M4 20h4l11-11-4-4L4 16v4z"></path><path d="m13.5 6.5 4 4"></path>'),
    info: svg('<circle cx="12" cy="12" r="9"></circle><path d="M12 11v5"></path><path d="M12 7.5v.01"></path>'),
    flame: svg('<path d="M12 3c1.5 4 5 5.2 5 9a5 5 0 0 1-10 0c0-1.6.7-2.8 1.6-3.8C9.7 9.6 11 8 12 3z"></path>'),
    dice: svg('<rect x="3" y="3" width="18" height="18" rx="4"></rect><circle cx="8.5" cy="8.5" r="1.1" fill="currentColor" stroke="none"></circle><circle cx="15.5" cy="8.5" r="1.1" fill="currentColor" stroke="none"></circle><circle cx="12" cy="12" r="1.1" fill="currentColor" stroke="none"></circle><circle cx="8.5" cy="15.5" r="1.1" fill="currentColor" stroke="none"></circle><circle cx="15.5" cy="15.5" r="1.1" fill="currentColor" stroke="none"></circle>'),
    search: svg('<circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path>'),
    grid: svg('<rect x="3" y="3" width="7" height="7" rx="1.5"></rect><rect x="14" y="3" width="7" height="7" rx="1.5"></rect><rect x="3" y="14" width="7" height="7" rx="1.5"></rect><rect x="14" y="14" width="7" height="7" rx="1.5"></rect>'),
    refresh: svg('<path d="M20 11a8 8 0 0 0-14.9-3"></path><path d="M4 4v4h4"></path><path d="M4 13a8 8 0 0 0 14.9 3"></path><path d="M20 20v-4h-4"></path>')
  };
  A.ICONS = ICONS;

  // ---------------------------------------------------------------------------
  // Formatting helpers
  // ---------------------------------------------------------------------------
  const fmt = (n) => numberFmt.format(Math.round(Number(n) || 0));
  const plural = (n, [one, few, many]) => {
    const abs = Math.abs(n) % 100; const last = abs % 10;
    if (n === 1) return one;
    if (last >= 2 && last <= 4 && !(abs >= 12 && abs <= 14)) return few;
    return many;
  };
  const countLabel = (n, forms) => fmt(n) + ' ' + plural(n, forms);
  const escapeHtml = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad2 = (n) => String(n).padStart(2, '0');
  const colorClass = (color) => (color === 'user' ? 'av-user' : 'av-' + (Number(color) % 8 || 0));
  const avatarHTML = (entry, size = '') => `<span class="avatar ${size} ${colorClass(entry.color)}" aria-hidden="true">${entry.avatar || '🎲'}</span>`;
  const chipRarity = (rarity, extra = '') => `<span class="chip rarity-chip rarity-${rarity} ${extra}">${RARITY_LABELS[rarity] || rarity}</span>`;
  const formatPercent = (p) => {
    if (p >= 10) return p.toLocaleString('pl-PL', { maximumFractionDigits: 1 }) + '%';
    if (p >= 1) return p.toLocaleString('pl-PL', { maximumFractionDigits: 2 }) + '%';
    if (p >= 0.1) return p.toLocaleString('pl-PL', { maximumFractionDigits: 3 }) + '%';
    return p.toLocaleString('pl-PL', { maximumFractionDigits: 4 }) + '%';
  };
  const formatOdds = (count) => count <= 1 ? '1 na 1 000 001' : '1 na ' + fmt(Math.round(TOTAL / count));
  Object.assign(A, { fmt, countLabel, escapeHtml, pad2, avatarHTML, chipRarity, formatPercent, formatOdds });

  const RARITY_TEXT = {
    trash: 'Tym razem entropia nie była hojna. Jutro los może odwrócić się o 180°.',
    common: 'Solidny, codzienny rzut. Większość liczb wygląda właśnie tak — i to też ma swój urok.',
    uncommon: 'Już coś iskrzy. Ten rzut jest rzadszy niż połowa możliwych liczb.',
    rare: 'Poważny kandydat do chwały. Rzadszy niż trzy czwarte wszystkich rzutów.',
    epic: 'Los się uśmiechnął. Tylko co dziesiąta liczba daje tyle EP.',
    anomaly: 'Anomalia! Jesteś w piątce najrzadszych rzutów w całym milionie możliwości.',
    mythic: 'Mityczny rzut. Statystycznie zdarza się rzadziej niż raz na sto prób.'
  };
  A.rarityMessage = (r) => RARITY_TEXT[r] || RARITY_TEXT.common;

  // ---------------------------------------------------------------------------
  // Persistent state
  // ---------------------------------------------------------------------------
  function defaultState() {
    return {
      version: 1, theme: 'system',
      profile: { id: null, name: '', avatar: '🎲', registered: false, createdAt: null },
      rolls: [],
      settings: { sound: true, reducedMotion: false },
      ui: { boardMode: 'today', collectionState: 'all', collectionRarity: 'all', collectionCategory: 'all', collectionQuery: '' }
    };
  }
  function loadState() {
    const base = defaultState();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return base;
      const parsed = JSON.parse(raw) || {};
      const s = Object.assign(base, parsed);
      s.profile = Object.assign(defaultState().profile, parsed.profile || {});
      s.settings = Object.assign(defaultState().settings, parsed.settings || {});
      s.ui = Object.assign(defaultState().ui, parsed.ui || {});
      if (!Array.isArray(s.rolls)) s.rolls = [];
      s.rolls = s.rolls.filter((r) => r && typeof r.n === 'number' && r.dateKey).map((r) => ({
        dateKey: String(r.dateKey), n: Math.max(0, Math.min(MAX, Math.floor(r.n))), ts: Number(r.ts) || 0
      }));
      if (!['light', 'dark', 'system'].includes(s.theme)) s.theme = 'system';
      if (!ROUTES.includes(s.ui.boardMode)) s.ui.boardMode = 'today';
      return s;
    } catch (error) { return base; }
  }
  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(A.state)); } catch (error) { /* storage can be unavailable — the session still works */ }
  }
  A.state = loadState();
  A.saveState = saveState;
  A.defaultState = defaultState;
  A.makeId = () => {
    try {
      const bytes = new Uint8Array(8); window.crypto.getRandomValues(bytes);
      return 'u-' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    } catch (error) { return 'u-' + Math.random().toString(36).slice(2, 12); }
  };
  A.todayKey = () => social.localDateKey(new Date());
  A.getTodayRoll = () => {
    const today = A.todayKey();
    const stored = A.state.rolls.find((r) => r.dateKey === today);
    if (!stored) return null;
    return { dateKey: stored.dateKey, ts: stored.ts, n: stored.n, result: social.evaluateNumber(stored.n) };
  };
  A.currentStreak = (today) => {
    const set = new Set(A.state.rolls.map((r) => r.dateKey));
    let day = today; let streak = 0;
    if (!set.has(day)) day = social.addDays(day, -1);
    while (set.has(day)) { streak++; day = social.addDays(day, -1); }
    return streak;
  };

  // ---------------------------------------------------------------------------
  // Theme & chrome
  // ---------------------------------------------------------------------------
  const darkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  const prefersDark = () => !!(darkQuery && darkQuery.matches);
  const resolvedTheme = () => (A.state.theme === 'dark' || (A.state.theme === 'system' && prefersDark()) ? 'dark' : 'light');
  function updateThemeIcon() {
    const btn = document.getElementById('theme-toggle');
    if (!btn) return;
    const t = A.state.theme;
    btn.innerHTML = t === 'light' ? ICONS.sun : t === 'dark' ? ICONS.moon : ICONS.monitor;
    const label = t === 'light' ? 'jasny' : t === 'dark' ? 'ciemny' : 'systemowy';
    btn.title = 'Motyw: ' + label + ' (kliknij, aby zmienić)';
    btn.setAttribute('aria-label', btn.title);
  }
  function applyTheme() {
    const theme = resolvedTheme();
    document.documentElement.dataset.theme = theme;
    document.body.classList.toggle('reduce-motion', !!A.state.settings.reducedMotion);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0C0D0F' : '#F3EFE5');
    updateThemeIcon();
    if (A.syncThemeButtons) A.syncThemeButtons();
  }
  function syncThemeButtons() {
    document.querySelectorAll('.theme-card').forEach((btn) => {
      const active = btn.dataset.theme === A.state.theme;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }
  function setTheme(theme) {
    if (!['light', 'dark', 'system'].includes(theme)) return;
    A.state.theme = theme; saveState(); applyTheme();
  }
  A.applyTheme = applyTheme; A.syncThemeButtons = syncThemeButtons;
  if (darkQuery && darkQuery.addEventListener) darkQuery.addEventListener('change', () => { if (A.state.theme === 'system') applyTheme(); });

  function prefersReducedMotion() {
    return !!A.state.settings.reducedMotion || !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  A.prefersReducedMotion = prefersReducedMotion;

  function currentRoute() {
    const raw = (location.hash || '').replace(/^#\/?/, '');
    const path = raw.split('?')[0];
    return ROUTES.includes(path) ? path : 'graj';
  }
  function updateChrome() {
    const route = currentRoute();
    document.querySelectorAll('[data-route]').forEach((el) => {
      const active = el.dataset.route === route;
      if (el.classList.contains('nav-link') || el.classList.contains('bottom-link') || el.classList.contains('settings-link')) {
        el.classList.toggle('is-active', active);
        if (active) el.setAttribute('aria-current', 'page'); else el.removeAttribute('aria-current');
      }
    });
    const btn = document.getElementById('profile-btn');
    if (btn) {
      const p = A.state.profile; const registered = !!p.registered;
      btn.innerHTML = `<span class="avatar avatar-sm ${registered ? 'av-user' : 'av-guest'}" aria-hidden="true">${registered ? escapeHtml(p.avatar) : '👤'}</span><span class="profile-name">${registered ? escapeHtml(p.name) : 'Zaloguj'}</span>`;
      btn.classList.toggle('is-registered', registered);
      btn.setAttribute('aria-label', registered ? 'Profil gracza ' + p.name : 'Zaloguj lub utwórz profil');
    }
    updateThemeIcon();
  }
  A.currentRoute = currentRoute; A.updateChrome = updateChrome;

  // ---------------------------------------------------------------------------
  // Modal, toast, confirm
  // ---------------------------------------------------------------------------
  let modalTrigger = null;
  let pendingConfirm = null;
  function openModal(html, trigger) {
    modalTrigger = trigger || document.activeElement;
    modalRoot.innerHTML = `<div class="modal-backdrop" data-modal-backdrop>${html}</div>`;
    modalRoot.classList.add('is-open');
    document.body.classList.add('modal-open');
    const target = modalRoot.querySelector('[data-autofocus]') || modalRoot.querySelector('.modal');
    if (target) requestAnimationFrame(() => { try { target.focus({ preventScroll: true }); } catch (error) { target.focus(); } });
  }
  function closeModal() {
    if (!modalRoot.classList.contains('is-open')) return;
    modalRoot.classList.remove('is-open');
    modalRoot.innerHTML = '';
    document.body.classList.remove('modal-open');
    pendingConfirm = null;
    if (modalTrigger && document.contains(modalTrigger)) { try { modalTrigger.focus({ preventScroll: true }); } catch (error) { /* ignore */ } }
    modalTrigger = null;
  }
  A.openModal = openModal; A.closeModal = closeModal;
  function openConfirm({ title, text, confirmLabel = 'Potwierdź', danger = true, onConfirm }) {
    pendingConfirm = onConfirm;
    openModal(`<div class="modal confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" tabindex="-1">
      <button type="button" class="icon-btn modal-close" data-action="close-modal" aria-label="Zamknij">${ICONS.close}</button>
      <span class="confirm-icon ${danger ? 'is-danger' : ''}">${danger ? ICONS.trash : ICONS.info}</span>
      <h2 id="confirm-title" class="display modal-title">${escapeHtml(title)}</h2>
      <p class="modal-lead">${escapeHtml(text)}</p>
      <div class="modal-actions">
        <button type="button" class="btn ${danger ? 'btn-coral' : 'btn-lime'}" data-action="confirm-yes">${escapeHtml(confirmLabel)}</button>
        <button type="button" class="btn btn-ghost" data-action="close-modal">Anuluj</button>
      </div>
    </div>`, document.activeElement);
  }
  A.openConfirm = openConfirm;
  A.runConfirm = () => { const fn = pendingConfirm; pendingConfirm = null; closeModal(); if (typeof fn === 'function') fn(); };

  document.addEventListener('keydown', (event) => {
    if (!modalRoot.classList.contains('is-open')) return;
    if (event.key === 'Escape') { event.preventDefault(); closeModal(); return; }
    if (event.key === 'Tab') {
      const nodes = Array.from(modalRoot.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')).filter((el) => el.offsetParent !== null);
      if (!nodes.length) return;
      const first = nodes[0], last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  });
  document.addEventListener('focusin', (event) => { if (event.target.matches && event.target.matches('.share-raw')) event.target.select(); });

  let toastTimer = null;
  function toast(message, type = 'info') {
    if (!toastRoot) return;
    const icon = type === 'success' ? ICONS.check : type === 'warn' ? ICONS.info : ICONS.spark;
    toastRoot.innerHTML = `<div class="toast toast-${type}" role="status">${icon}<span>${escapeHtml(message)}</span></div>`;
    toastRoot.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastRoot.classList.remove('is-visible');
      setTimeout(() => { if (!toastRoot.classList.contains('is-visible')) toastRoot.innerHTML = ''; }, 240);
    }, 3400);
  }
  A.toast = toast;

  // ---------------------------------------------------------------------------
  // Audio (tiny synth — no assets, unlocked by the roll click)
  // ---------------------------------------------------------------------------
  let audioCtx = null;
  function ensureAudio() {
    if (!A.state.settings.sound) return null;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      return audioCtx;
    } catch (error) { return null; }
  }
  function tone(freq, { dur = 0.08, type = 'sine', gain = 0.03, delay = 0, slideTo = null } = {}) {
    const ctx = ensureAudio(); if (!ctx) return;
    try {
      const t0 = ctx.currentTime + delay;
      const osc = ctx.createOscillator(); const g = ctx.createGain();
      osc.type = type; osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(t0); osc.stop(t0 + dur + 0.03);
    } catch (error) { /* audio is optional */ }
  }
  A.ensureAudio = ensureAudio; A.tone = tone;
  A.playStartSound = () => { tone(180, { dur: 0.14, type: 'triangle', gain: 0.04, slideTo: 430 }); };
  A.playTickSound = () => { tone(420 + Math.random() * 420, { dur: 0.028, type: 'square', gain: 0.012 }); };
  A.playWinSound = (rarity) => {
    const chords = {
      rare: [523.25, 659.25, 783.99], epic: [523.25, 659.25, 783.99, 1046.5],
      anomaly: [523.25, 659.25, 783.99, 1046.5, 1318.5], mythic: [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568]
    };
    if (!chords[rarity]) { tone(523.25, { dur: 0.09, type: 'sine', gain: 0.022 }); return; }
    chords[rarity].forEach((f, i) => tone(f, { dur: rarity === 'mythic' ? 0.55 : 0.34, type: 'triangle', gain: 0.036, delay: i * 0.085 }));
  };

  // ---------------------------------------------------------------------------
  // Confetti (canvas particles, used only for epic+ rolls)
  // ---------------------------------------------------------------------------
  let confettiRaf = null;
  A.launchConfetti = (rarity) => {
    if (prefersReducedMotion() || !['epic', 'anomaly', 'mythic'].includes(rarity)) return;
    const canvas = document.getElementById('confetti-canvas'); if (!canvas) return;
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    if (confettiRaf) cancelAnimationFrame(confettiRaf);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = window.innerWidth, H = window.innerHeight;
    canvas.width = Math.floor(W * dpr); canvas.height = Math.floor(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = rarity === 'mythic' ? 170 : rarity === 'anomaly' ? 120 : 80;
    const colors = ['#C6F432', '#FF6B57', '#3355FF', '#FF9AD1', '#C9B6FF', '#FFD447', '#F4F0E6', '#111111'];
    const particles = Array.from({ length: count }, (_, i) => {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
      const speed = 360 + Math.random() * 620;
      return {
        x: W * (0.25 + Math.random() * 0.5), y: H * (0.18 + Math.random() * 0.2),
        vx: Math.cos(angle) * speed + (Math.random() - 0.5) * 260, vy: Math.sin(angle) * speed,
        w: 7 + Math.random() * 9, h: 5 + Math.random() * 9, color: colors[i % colors.length],
        rot: Math.random() * Math.PI * 2, vr: (Math.random() - 0.5) * 12, round: Math.random() > 0.68, life: 0.75 + Math.random() * 0.45
      };
    });
    const start = performance.now();
    const duration = rarity === 'mythic' ? 3200 : 2600;
    function frame(now) {
      const elapsed = now - start; const t = elapsed / 1000;
      ctx.clearRect(0, 0, W, H);
      const fade = elapsed > duration - 500 ? Math.max(0, (duration - elapsed) / 500) : 1;
      ctx.globalAlpha = fade;
      for (const p of particles) {
        const px = p.x + p.vx * t; const py = p.y + p.vy * t + 0.5 * 1150 * t * t;
        const rot = p.rot + p.vr * t;
        ctx.save(); ctx.translate(px, py); ctx.rotate(rot); ctx.fillStyle = p.color;
        if (p.round) { ctx.beginPath(); ctx.arc(0, 0, p.w * 0.55, 0, Math.PI * 2); ctx.fill(); }
        else ctx.fillRect(-p.w / 2, -p.h / 2, p.w, Math.abs(Math.cos(rot * 1.4)) * p.h + 2);
        ctx.restore();
      }
      if (elapsed < duration) confettiRaf = requestAnimationFrame(frame);
      else { ctx.clearRect(0, 0, W, H); confettiRaf = null; }
    }
    confettiRaf = requestAnimationFrame(frame);
  };

  // ---------------------------------------------------------------------------
  // Share text, clipboard, canvas card
  // ---------------------------------------------------------------------------
  A.shareUrl = () => {
    if (/^https?:$/.test(location.protocol)) return location.href.split('#')[0];
    return 'https://rngdle.lab/';
  };
  A.buildShareText = (result, dateKey) => {
    const emojis = result.badges.slice(0, 8).map((b) => b.emoji).join(' ');
    return [
      `RNGdle · ${social.formatDateShort(dateKey)}`,
      `🎲 ${fmt(result.n)} → ${fmt(result.ep)} EP`,
      `${RARITY_LABELS[result.rarity]} · TOP ${result.topLabel} · ${result.badgeCount} ${plural(result.badgeCount, ['odznaka', 'odznaki', 'odznak'])}`,
      emojis,
      `Zagraj: ${A.shareUrl()}`
    ].join('\n');
  };
  async function copyText(text) {
    try { if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; } } catch (error) { /* fall through */ }
    try {
      const ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0'; document.body.appendChild(ta);
      ta.select(); ta.setSelectionRange(0, ta.value.length);
      const ok = document.execCommand('copy'); ta.remove(); return ok;
    } catch (error) { return false; }
  }
  A.copyText = copyText;

  const RARITY_HEX = { trash: '#8A8275', common: '#64748B', uncommon: '#22A34A', rare: '#3B6CFF', epic: '#8B5CF6', anomaly: '#F0448F', mythic: '#FFC53D' };
  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath(); ctx.moveTo(x + rr, y); ctx.arcTo(x + w, y, x + w, y + h, rr); ctx.arcTo(x + w, y + h, x, y + h, rr); ctx.arcTo(x, y + h, x, y, rr); ctx.arcTo(x, y, x + w, y, rr); ctx.closePath();
  }
  A.drawShareCard = (ctx, result, dateKey) => {
    const W = 1080, H = 1080;
    const cream = '#F5F0E4', lime = '#C6F432', dark = '#0D0F12', muted = 'rgba(245,240,228,0.62)';
    const rHex = RARITY_HEX[result.rarity] || RARITY_HEX.common;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = dark; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(245,240,228,0.075)';
    for (let y = 22; y < H; y += 38) for (let x = 22; x < W; x += 38) ctx.fillRect(x, y, 2.5, 2.5);
    ctx.save(); ctx.globalAlpha = 0.18; ctx.fillStyle = lime; ctx.beginPath(); ctx.arc(980, 90, 210, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FF6B57'; ctx.beginPath(); ctx.arc(60, 1020, 230, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8B7BFF'; ctx.beginPath(); ctx.arc(1020, 960, 130, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    ctx.strokeStyle = 'rgba(245,240,228,0.22)'; ctx.lineWidth = 2; roundRect(ctx, 40, 40, 1000, 1000, 36); ctx.stroke();

    // header
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = lime; ctx.font = '58px "Archivo Black", "Arial Black", sans-serif'; ctx.fillText('✦', 86, 134);
    ctx.fillStyle = cream; ctx.fillText('RNGdle', 154, 132);
    const brandW = ctx.measureText('RNGdle').width;
    ctx.fillStyle = '#FF6B57'; ctx.fillText('.', 154 + brandW - 6, 132);
    ctx.textAlign = 'right'; ctx.fillStyle = muted; ctx.font = '600 25px "JetBrains Mono", monospace';
    ctx.fillText(social.formatDateShort(dateKey), 994, 126);

    // label + number
    ctx.textAlign = 'center';
    ctx.fillStyle = lime; ctx.font = '700 24px "JetBrains Mono", monospace';
    ctx.fillText('W Y L O S O W A N O', 540, 238);
    const numText = fmt(result.n);
    ctx.fillStyle = cream; ctx.font = `800 ${numText.length > 8 ? 126 : 162}px "JetBrains Mono", monospace`;
    ctx.fillText(numText, 540, 426);

    // EP row
    const epText = fmt(result.ep);
    ctx.font = '104px "Archivo Black", "Arial Black", sans-serif';
    const epW = ctx.measureText(epText).width;
    ctx.font = '700 42px "JetBrains Mono", monospace';
    const unitW = ctx.measureText('EP').width;
    const gap = 22; const epX = 540 - (epW + gap + unitW) / 2;
    ctx.textAlign = 'left'; ctx.fillStyle = lime; ctx.font = '104px "Archivo Black", "Arial Black", sans-serif';
    ctx.fillText(epText, epX, 590);
    ctx.font = '700 42px "JetBrains Mono", monospace'; ctx.fillText('EP', epX + epW + gap, 588);

    // rarity line
    ctx.textAlign = 'center';
    ctx.fillStyle = rHex; ctx.font = '700 38px "JetBrains Mono", monospace';
    const rarityLabel = RARITY_LABELS[result.rarity] || result.rarity;
    const topLabel = 'TOP ' + result.topLabel;
    ctx.font = '700 38px "JetBrains Mono", monospace';
    const w1 = ctx.measureText(rarityLabel).width, w2 = ctx.measureText(topLabel).width, dotW = 56;
    const totalW = w1 + dotW + w2; const startX = 540 - totalW / 2;
    ctx.textAlign = 'left'; ctx.fillStyle = rHex; ctx.fillText(rarityLabel, startX, 678);
    ctx.fillStyle = muted; ctx.fillText('·', startX + w1 + dotW / 2 - 7, 678);
    ctx.fillStyle = cream; ctx.fillText(topLabel, startX + w1 + dotW, 678);

    // badge emojis
    const shown = result.badges.slice(0, 6);
    const circleR = 46, gapX = 112, rowW = (shown.length - 1) * gapX;
    shown.forEach((b, i) => {
      const cx = 540 - rowW / 2 + i * gapX, cy = 804;
      ctx.beginPath(); ctx.arc(cx, cy, circleR, 0, Math.PI * 2);
      ctx.fillStyle = '#1B1E25'; ctx.fill();
      ctx.strokeStyle = RARITY_HEX[b.rarity] || rHex; ctx.lineWidth = 3; ctx.stroke();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '48px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
      ctx.fillStyle = cream; ctx.fillText(b.emoji, cx, cy + 3);
    });
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'center'; ctx.fillStyle = muted; ctx.font = '600 24px "JetBrains Mono", monospace';
    ctx.fillText(`${result.badgeCount} ${plural(result.badgeCount, ['ODZNAKA', 'ODZNAKI', 'ODZNAK'])}  ·  ${plural(result.badgeCount, ['RZADKI SKARB', 'RZADKIE SKARBY', 'RZADKICH SKARBÓW'])}`.replace('  ·  ', '  ·  '), 540, 918);

    // footer
    ctx.strokeStyle = 'rgba(245,240,228,0.18)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(86, 958); ctx.lineTo(994, 958); ctx.stroke();
    ctx.textAlign = 'left'; ctx.fillStyle = cream; ctx.font = '500 25px "Space Grotesk", sans-serif';
    ctx.fillText('Jeden rzut dziennie. Milion możliwości.', 86, 1002);
    ctx.textAlign = 'right'; ctx.fillStyle = lime; ctx.font = '700 24px "JetBrains Mono", monospace';
    ctx.fillText('rngdle.lab', 994, 1002);
  };
  A.downloadShareCard = async () => {
    const roll = A.getTodayRoll();
    if (!roll) { toast('Najpierw wylosuj dzisiaj liczbę.', 'warn'); return; }
    try {
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      const canvas = document.createElement('canvas'); canvas.width = 1080; canvas.height = 1080;
      A.drawShareCard(canvas.getContext('2d'), roll.result, roll.dateKey);
      canvas.toBlob((blob) => {
        if (!blob) { toast('Nie udało się wygenerować karty. Spróbuj ponownie.', 'warn'); return; }
        const url = URL.createObjectURL(blob); const a = document.createElement('a');
        a.href = url; a.download = `rngdle-${roll.dateKey}-${roll.n}.png`; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        toast('Karta PNG zapisana. Możesz ją wrzucić gdzie chcesz!', 'success');
      }, 'image/png');
    } catch (error) { toast('Nie udało się wygenerować karty.', 'warn'); }
  };

  // Entry registry shared by landing, result, leaderboard and modals.
  A.entryRegistry = new Map();
  A.activeBoard = null;
  A.registerBoard = (board) => {
    A.entryRegistry = new Map();
    if (board && board.entries) board.entries.forEach((e) => A.entryRegistry.set(String(e.id), e));
  };
})();
