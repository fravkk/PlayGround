/*
 * RNGdle social layer: deterministic simulated community, leaderboard ranges,
 * roll evaluation helpers and collection statistics. Runs entirely in the browser.
 */
(function (root) {
  'use strict';
  const core = root.RNGdleCore;
  const catalog = root.RNGDLE_CATALOG;
  if (!core || !catalog) throw new Error('RNGdle core and catalog must load before leaderboard.js');

  const TOTAL = catalog.totalNumbers;
  const MAX = TOTAL - 1;
  const quantiles = catalog.quantiles;
  const thresholds = catalog.thresholds;
  const metaById = catalog.badges;

  // ---------------------------------------------------------------------------
  // Dates
  // ---------------------------------------------------------------------------
  const pad2 = (n) => String(n).padStart(2, '0');
  function localDateKey(date = new Date()) {
    return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
  }
  function dateFromKey(key) {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d, 12, 0, 0, 0);
  }
  function addDays(key, delta) {
    const d = dateFromKey(key);
    d.setDate(d.getDate() + delta);
    return localDateKey(d);
  }
  function dayNumber(key) {
    const [y, m, d] = key.split('-').map(Number);
    return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  }
  const MONTHS_PL = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
  const MONTHS_PL_NOM = ['styczeń', 'luty', 'marzec', 'kwiecień', 'maj', 'czerwiec', 'lipiec', 'sierpień', 'wrzesień', 'październik', 'listopad', 'grudzień'];
  const WEEKDAYS_PL = ['niedziela', 'poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota'];
  function formatDateLong(key) {
    const d = dateFromKey(key);
    return d.getDate() + ' ' + MONTHS_PL[d.getMonth()] + ' ' + d.getFullYear();
  }
  function formatDateShort(key) {
    const d = dateFromKey(key);
    return pad2(d.getDate()) + '.' + pad2(d.getMonth() + 1) + '.' + d.getFullYear();
  }
  function weekdayName(key) { return WEEKDAYS_PL[dateFromKey(key).getDay()]; }

  // ---------------------------------------------------------------------------
  // Deterministic randomness for the simulated community
  // ---------------------------------------------------------------------------
  function hashString(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b);
    h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35);
    h ^= h >>> 16;
    return h >>> 0;
  }
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function seededUnit(key) { return mulberry32(hashString(key))(); }

  // Uniform draw from the full 0..1 000 000 domain (rejection sampling removes modulo bias).
  function secureRandomNumber() {
    const range = TOTAL;
    const limit = Math.floor(4294967296 / range) * range;
    const buf = new Uint32Array(1);
    let value;
    do {
      if (root.crypto && root.crypto.getRandomValues) root.crypto.getRandomValues(buf);
      else buf[0] = Math.floor(Math.random() * 4294967296);
      value = buf[0];
    } while (value >= limit);
    return value % range;
  }

  // ---------------------------------------------------------------------------
  // Evaluation & rarity
  // ---------------------------------------------------------------------------
  const evalCache = new Map();
  function formatTop(topPercent) {
    if (topPercent <= 0.05) return '0,1%';
    if (topPercent >= 10) return Math.round(topPercent) + '%';
    if (topPercent >= 1) return (Math.round(topPercent * 10) / 10).toLocaleString('pl-PL', { maximumFractionDigits: 1 }) + '%';
    return (Math.round(topPercent * 10) / 10).toLocaleString('pl-PL', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%';
  }
  function tierForEP(ep) {
    if (ep <= thresholds.trash) return 'trash';
    if (ep <= thresholds.common) return 'common';
    if (ep <= thresholds.uncommon) return 'uncommon';
    if (ep <= thresholds.rare) return 'rare';
    if (ep <= thresholds.epic) return 'epic';
    if (ep <= thresholds.anomaly) return 'anomaly';
    return 'mythic';
  }
  function rarityStats(ep) {
    let lo = 0, hi = quantiles.length - 1, ans = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (quantiles[mid] <= ep) { ans = mid; lo = mid + 1; } else hi = mid - 1;
    }
    const topPercent = ans < 0 ? 100 : Math.max(0.01, 100 - ans / 10);
    return { rarity: tierForEP(ep), topPercent, topLabel: formatTop(topPercent) };
  }
  function evaluateNumber(n) {
    const hit = evalCache.get(n);
    if (hit) return hit;
    const base = core.evaluateBase(n);
    const badges = base.matches.map((m) => {
      const meta = metaById[m.id];
      return {
        id: m.id, name: meta.name, emoji: meta.emoji, desc: meta.desc, category: meta.category,
        rarity: meta.rarity, score: meta.score, percent: meta.percent,
        positions: m.positions || null, note: m.note || null, whole: !!m.whole
      };
    });
    badges.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, 'pl'));
    const ep = badges.reduce((sum, b) => sum + b.score, 0);
    const stats = rarityStats(ep);
    const result = {
      n, s: base.s, digits: base.s.split('').map(Number), badges, ep, badgeCount: badges.length,
      rarity: stats.rarity, topPercent: stats.topPercent, topLabel: stats.topLabel
    };
    evalCache.set(n, result);
    return result;
  }

  // ---------------------------------------------------------------------------
  // Simulated players
  // ---------------------------------------------------------------------------
  const BOT_NAMES = [
    'kacper_w', 'losowa_ania', 'entropia_99', 'pan_kalkulator', 'szczesciarz_7', 'noclip', 'dagmara', 'mati_xd',
    'krol_cyfr', 'bitwa_o_ep', 'panna_mono', 'ziom_z_losu', 'ola_2137', 'kubson', 'licznik', 'cyfrowa_zjawa',
    'pan_palindrom', 'asia_7', 'beton', 'dyskretny_sum', 'nocny_roll', 'misia_rng', 'qwerty_404', 'suchar_69',
    'lodowy_janusz', 'grafit', 'kropka', 'anty_los', 'wiadro', 'kwas', 'szymon_k', 'mleczny',
    'babel', 'kombinator', 'tetra', 'sigma_88', 'neuron', 'chaos_gaming', 'mucha', 'trzysetny',
    'kasia_k', 'zwyciezca', 'stary_wyga', 'junior', 'sroka', 'krecik', 'lisek', 'borsuk',
    'wilk_morski', 'owsianka', 'pixel_king', 'kawa_na_wynos', 'edek', 'gosia', 'jacek_placek', 'adi',
    'kordian', 'luna', 'orion', 'wers', 'alfa', 'beta', 'gamma', 'delta'
  ];
  const AVATARS = ['🦊', '🐸', '🐙', '🦄', '🐼', '👾', '🤖', '🐝', '🦖', '🐳', '🦉', '🍄', '🐢', '🦩', '🐺', '🪐', '🌵', '🍕', '🎲', '🧠', '👽', '🐧', '🦁', '🍩', '⚡', '🎯', '🔮', '🧩', '🚀', '🐙', '🦆', '🪩'];
  const TAGLINES = [
    'Kolekcjonerka rzadkich cyfr.', 'Wierzy w siłę dużych liczb.', 'Statystycznie szczęśliwy.',
    'Los mu jeszcze nic nie zwrócił.', 'Analizuje każdą cyfrę po kolei.', 'Tu tylko po to, by pobić rekord.',
    'Kocha palindromy i dobre herbaty.', 'Od rana czeka na północ.', 'Ciśnie po cichu na ranking.',
    'Szuka sensu w liczbach.', 'Entropia to jej drugie imię.', 'Rzuca raz i nie żałuje.',
    'Optymista losowy.', 'Matematyka snów.', 'Zawsze sprawdza sumę cyfr.', 'Nowy dzień, nowy rzut.'
  ];
  const BOT_COUNT = BOT_NAMES.length;

  const BOT_SPECIALS = [
    5040, 314159, 271828, 987654, 123456, 59049, 531441, 40320, 362880, 777777, 888888, 999999,
    111111, 333333, 666666, 696969, 424242, 690420, 31415, 27182, 548834, 54748, 93084, 1634,
    9474, 8208, 1024, 4096, 8192, 32768, 524288, 6561, 19683, 177147, 77777, 88888, 99999, 54321,
    12345, 404040, 101010, 100001, 110011, 999983, 161803, 420420, 12321, 123123
  ];

  const BOTS = BOT_NAMES.map((name, i) => {
    const seed = hashString('bot|' + name);
    return {
      id: 'bot-' + i, index: i, name, avatar: AVATARS[(seed + i) % AVATARS.length],
      tagline: TAGLINES[(seed >>> 5) % TAGLINES.length], color: i % 8
    };
  });

  function botNumberForDay(botIndex, dateKey) {
    const day = dayNumber(dateKey);
    if (botIndex < 3) {
      const start = day * 3 + botIndex;
      return BOT_SPECIALS[((start % BOT_SPECIALS.length) + BOT_SPECIALS.length) % BOT_SPECIALS.length];
    }
    const digit = dateKey.charCodeAt(dateKey.length - 1) - 48;
    const rng = mulberry32(hashString(dateKey + '|' + BOTS[botIndex].id + '|' + digit));
    return Math.floor(rng() * TOTAL);
  }

  // one roll per simulated player per day
  const dailyBotCache = new Map();
  function botDayResults(dateKey) {
    let day = dailyBotCache.get(dateKey);
    if (day) return day;
    day = BOTS.map((bot, i) => {
      const n = botNumberForDay(i, dateKey);
      return { bot, n, result: evaluateNumber(n) };
    });
    dailyBotCache.set(dateKey, day);
    if (dailyBotCache.size > 45) dailyBotCache.delete(dailyBotCache.keys().next().value);
    return day;
  }

  // ---------------------------------------------------------------------------
  // Ranges & boards
  // ---------------------------------------------------------------------------
  function daysForMode(mode, todayKey) {
    if (mode === 'today') return [todayKey];
    if (mode === 'week') {
      const d = dateFromKey(todayKey);
      const offset = (d.getDay() + 6) % 7; // Monday = 0
      const monday = addDays(todayKey, -offset);
      const days = [];
      for (let i = 0; i <= offset; i++) days.push(addDays(monday, i));
      return days;
    }
    if (mode === 'all' || mode === 'collection') {
      const days = [];
      for (let i = 29; i >= 0; i--) days.push(addDays(todayKey, -i));
      return days;
    }
    return [todayKey];
  }

  function makeBotEntry(bot, dayResults) {
    let totalEp = 0, count = 0;
    let best = null;
    const badgeMap = new Map();
    for (const { result } of dayResults) {
      totalEp += result.ep;
      count++;
      if (!best || result.ep > best.ep || (result.ep === best.ep && result.n > best.n)) best = result;
      for (const badge of result.badges) if (!badgeMap.has(badge.id)) badgeMap.set(badge.id, badge);
    }
    return {
      id: bot.id, name: bot.name, avatar: bot.avatar, tagline: bot.tagline, color: bot.color,
      isUser: false, totalEp, ep: totalEp, count, bestNumber: best.n, best: best,
      badges: best.badges, badgeSet: badgeMap, uniqueBadgeCount: badgeMap.size
    };
  }

  function parseUserRolls(userRolls) {
    // Accepts [{dateKey, n, ts}] and returns normalized evaluated rolls, newest first.
    return (userRolls || []).map((r) => ({ dateKey: r.dateKey, ts: r.ts || 0, n: r.n, result: evaluateNumber(r.n) }))
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey) || b.ts - a.ts);
  }

  function makeUserEntry(userRolls, profile) {
    if (!userRolls.length) return null;
    let totalEp = 0, best = null;
    const badgeMap = new Map();
    for (const roll of userRolls) {
      const r = roll.result;
      totalEp += r.ep;
      if (!best || r.ep > best.ep || (r.ep === best.ep && r.n > best.n)) best = r;
      for (const badge of r.badges) if (!badgeMap.has(badge.id)) badgeMap.set(badge.id, badge);
    }
    return {
      id: (profile && profile.id) || 'local', name: (profile && profile.name) || 'Gracz', avatar: (profile && profile.avatar) || '🎲',
      tagline: 'To Twój lokalny profil.', color: 'user', isUser: true,
      totalEp, ep: totalEp, count: userRolls.length, bestNumber: best.n, best,
      badges: best.badges, badgeSet: badgeMap, uniqueBadgeCount: badgeMap.size
    };
  }

  const botBoardCache = new Map();
  function getBoard(mode, todayKey, userRolls, profile) {
    const days = daysForMode(mode, todayKey);
    const cacheKey = mode + '|' + todayKey;
    let botEntries = botBoardCache.get(cacheKey);
    if (!botEntries) {
      botEntries = BOTS.map((bot) => makeBotEntry(bot, days.map((day) => botDayResults(day)[bot.index])));
      botBoardCache.set(cacheKey, botEntries);
      if (botBoardCache.size > 12) botBoardCache.delete(botBoardCache.keys().next().value);
    }
    const parsed = parseUserRolls(userRolls);
    const daySet = new Set(days);
    const userInRange = parsed.filter((r) => daySet.has(r.dateKey));
    const userEntry = makeUserEntry(userInRange, profile);
    const entries = botEntries.slice();
    if (userEntry) entries.push(userEntry);
    if (mode === 'collection') {
      entries.sort((a, b) => b.uniqueBadgeCount - a.uniqueBadgeCount || b.totalEp - a.totalEp || a.name.localeCompare(b.name, 'pl'));
    } else {
      entries.sort((a, b) => b.totalEp - a.totalEp || b.bestNumber - a.bestNumber || a.name.localeCompare(b.name, 'pl'));
    }
    entries.forEach((e, i) => { e.rank = i + 1; });
    const userRank = userEntry ? entries.indexOf(userEntry) + 1 : null;
    return { mode, days, entries, userEntry, userRank, totalPlayers: entries.length };
  }

  function getDailyBest(todayKey, userRolls, profile) {
    const board = getBoard('today', todayKey, userRolls, profile);
    return board.entries[0];
  }

  function getCommunityStats(todayKey) {
    const seed = hashString('community|' + todayKey);
    const rng = mulberry32(seed);
    const rollsToday = 15420 + Math.floor(rng() * 6800);
    const online = 240 + Math.floor(rng() * 380);
    const countries = 38 + Math.floor(rng() * 14);
    return { rollsToday, online, countries };
  }

  function getCollectionFromRolls(userRolls) {
    const map = new Map();
    const parsed = parseUserRolls(userRolls);
    for (const roll of parsed) {
      for (const badge of roll.result.badges) {
        let item = map.get(badge.id);
        if (!item) {
          item = { badge, count: 0, firstDate: roll.dateKey, lastDate: roll.dateKey, firstRoll: roll };
          map.set(badge.id, item);
        }
        item.count++;
        if (roll.dateKey < item.firstDate) { item.firstDate = roll.dateKey; item.firstRoll = roll; }
        if (roll.dateKey > item.lastDate) item.lastDate = roll.dateKey;
      }
    }
    return map;
  }

  function getLifetimeStats(userRolls) {
    const parsed = parseUserRolls(userRolls);
    let totalEp = 0, best = null;
    const set = new Set();
    for (const roll of parsed) {
      totalEp += roll.result.ep;
      if (!best || roll.result.ep > best.ep) best = roll.result;
      for (const badge of roll.result.badges) set.add(badge.id);
    }
    return { rolls: parsed.length, totalEp, uniqueBadges: set.size, bestRoll: best, averageEp: parsed.length ? Math.round(totalEp / parsed.length) : 0 };
  }

  // Global badge counts across all simulated players for the last 30 days (used on rules/collection teaser).
  function getCommunityBadgeTotals(todayKey) {
    const key = 'badgeTotals|' + todayKey;
    if (communityBadgeCache.has(key)) return communityBadgeCache.get(key);
    const counts = new Map();
    for (const day of daysForMode('all', todayKey)) {
      for (const { result } of botDayResults(day)) {
        for (const b of result.badges) counts.set(b.id, (counts.get(b.id) || 0) + 1);
      }
    }
    communityBadgeCache.set(key, counts);
    return counts;
  }
  const communityBadgeCache = new Map();

  root.RNGdleSocial = {
    localDateKey, dateFromKey, addDays, formatDateLong, formatDateShort, weekdayName,
    hashString, mulberry32, seededUnit, secureRandomNumber,
    evaluateNumber, rarityStats, tierForEP, formatTop,
    getBoard, getDailyBest, getCommunityStats, getCollectionFromRolls, getLifetimeStats,
    getCommunityBadgeTotals, parseUserRolls, daysForMode, BOTS, BOT_SPECIALS, MONTHS_PL_NOM
  };
})(typeof window !== 'undefined' ? window : globalThis);
