/*
 * RNGdle core — badge rules shared by the browser game and the offline calibrator.
 * Every badge check receives a compact context describing one number and returns
 * either null (no badge) or a contributor hint used to colour the digits in the UI.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.RNGdleCore = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const MAX = 1000000;
  const TOTAL = MAX + 1;
  const RARITY_ORDER = ['common', 'uncommon', 'rare', 'epic', 'anomaly', 'mythic'];
  const NUMBER_RARITY_ORDER = ['trash', 'common', 'uncommon', 'rare', 'epic', 'anomaly', 'mythic'];
  const RARITY_LABELS = {
    trash: 'TRASH', common: 'COMMON', uncommon: 'UNCOMMON', rare: 'RARE',
    epic: 'EPIC', anomaly: 'ANOMALY', mythic: 'MYTHIC'
  };
  const CATEGORIES = [
    { id: 'cyfry', label: 'Cyfry', icon: '🔢' },
    { id: 'forma', label: 'Wzory', icon: '🌀' },
    { id: 'arytmetyka', label: 'Arytmetyka', icon: '➗' },
    { id: 'kultowe', label: 'Kultowe', icon: '😏' }
  ];

  const fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const ALL_POS = (len) => Array.from({ length: len }, (_, i) => i);
  const SUPER = ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹', '¹⁰', '¹¹', '¹²'];
  const sup = (n) => String(n).split('').map((c) => SUPER[Number(c)]).join('');

  // ---------------------------------------------------------------------------
  // Number theory helpers
  // ---------------------------------------------------------------------------
  function isPrime(n) {
    if (n < 2) return false;
    if (n === 2 || n === 3) return true;
    if (n % 2 === 0 || n % 3 === 0) return false;
    for (let d = 5; d * d <= n; d += 6) {
      if (n % d === 0 || n % (d + 2) === 0) return false;
    }
    return true;
  }

  function integerRoot(n, k) {
    if (n < 0) return -1;
    if (n === 0) return 0;
    const r = Math.round(Math.pow(n, 1 / k));
    for (let c = Math.max(0, r - 2); c <= r + 2; c++) {
      if (Math.pow(c, k) === n) return c;
    }
    return -1;
  }

  const FACTORIALS = [1, 1, 2, 6, 24, 120, 720, 5040, 40320, 362880];
  const FACTORIAL_SET = new Map(FACTORIALS.map((v, i) => [v, i]));
  const FIBONACCI = (() => {
    const out = [];
    let a = 1, b = 2;
    while (a <= MAX) { out.push(a); const c = a + b; a = b; b = c; }
    return out;
  })();
  const FIBONACCI_SET = new Set(FIBONACCI);
  const POWERS_OF_TWO = Array.from({ length: 19 }, (_, i) => Math.pow(2, i + 1));
  const POWER_TWO_SET = new Set(POWERS_OF_TWO);
  const POWERS_OF_THREE = Array.from({ length: 12 }, (_, i) => Math.pow(3, i + 1));
  const POWER_THREE_SET = new Set(POWERS_OF_THREE);
  const PERFECT_NUMBERS = new Set([6, 28, 496, 8128]);
  const ARMSTRONG = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 153, 370, 371, 407, 1634, 8208, 9474, 54748, 92727, 93084, 548834]);
  const CRYSTAL_BALL = new Set([314, 3141, 31415, 314159]);
  const EULER = new Set([271, 2718, 27182, 271828]);

  // ---------------------------------------------------------------------------
  // Context builder
  // ---------------------------------------------------------------------------
  function makeCtx(n) {
    const s = String(n);
    const digits = new Array(s.length);
    const count = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    let sum = 0;
    for (let i = 0; i < s.length; i++) {
      const d = s.charCodeAt(i) - 48;
      digits[i] = d;
      count[d]++;
      sum += d;
    }
    const distinct = count.reduce((a, c) => a + (c > 0 ? 1 : 0), 0);
    return { n, s, digits, len: s.length, count, sum, distinct };
  }

  function occurrence(ctx, digit, times) {
    const out = [];
    for (let i = 0; i < ctx.len && out.length < times; i++) if (ctx.digits[i] === digit) out.push(i);
    return out;
  }

  function multiDigitOccurrence(ctx, minCount, times) {
    for (let d = 0; d < 10; d++) if (ctx.count[d] >= minCount) return { positions: occurrence(ctx, d, times) };
    return null;
  }

  function containsRun(ctx, length, step) {
    // Consecutive digits moving by `step` (+1 or -1) at some position.
    for (let i = 0; i + length <= ctx.len; i++) {
      let ok = true;
      for (let j = 1; j < length; j++) {
        if (ctx.digits[i + j] - ctx.digits[i + j - 1] !== step) { ok = false; break; }
      }
      if (ok) return { positions: Array.from({ length }, (_, k) => i + k) };
    }
    return null;
  }

  function repeatedSubstring(ctx) {
    const s = ctx.s;
    for (let L = 2; L * 2 <= ctx.len; L++) {
      for (let i = 0; i + 2 * L <= ctx.len; i++) {
        for (let j = i + L; j + L <= ctx.len; j++) {
          if (s.slice(i, i + L) === s.slice(j, j + L)) {
            return { positions: Array.from({ length: L }, (_, k) => i + k).concat(Array.from({ length: L }, (_, k) => j + k)) };
          }
        }
      }
    }
    return null;
  }

  function firstRepeatDigit(ctx) {
    for (let i = 0; i + 1 < ctx.len; i++) if (ctx.digits[i] === ctx.digits[i + 1]) return { positions: [i, i + 1] };
    return null;
  }

  function runOfEqual(ctx, length) {
    for (let i = 0; i + length <= ctx.len; i++) {
      let ok = true;
      for (let j = 1; j < length; j++) if (ctx.digits[i + j] !== ctx.digits[i]) { ok = false; break; }
      if (ok) return { positions: Array.from({ length }, (_, k) => i + k) };
    }
    return null;
  }

  function hop(ctx, repeats) {
    for (let start = 0; start + (repeats - 1) * 2 < ctx.len; start++) {
      let ok = true;
      for (let k = 1; k < repeats; k++) if (ctx.digits[start + k * 2] !== ctx.digits[start]) { ok = false; break; }
      if (ok) return { positions: Array.from({ length: repeats }, (_, k) => start + k * 2) };
    }
    return null;
  }

  function monotonicShape(ctx) {
    // Returns {up, down, strictStart, strictEnd, dir} for sign sequence of adjacent diffs.
    const diffs = [];
    for (let i = 1; i < ctx.len; i++) diffs.push(Math.sign(ctx.digits[i] - ctx.digits[i - 1]));
    return diffs;
  }

  function mountain(ctx) {
    const { digits, len } = ctx;
    if (len < 3) return false;
    for (let p = 1; p < len - 1; p++) {
      let up = false, down = false, ok = true;
      for (let i = 1; i <= p; i++) { if (digits[i] < digits[i - 1]) { ok = false; break; } if (digits[i] > digits[i - 1]) up = true; }
      if (!ok) continue;
      for (let i = p + 1; i < len; i++) { if (digits[i] > digits[i - 1]) { ok = false; break; } if (digits[i] < digits[i - 1]) down = true; }
      if (ok && up && down) return true;
    }
    return false;
  }

  function valley(ctx) {
    const { digits, len } = ctx;
    if (len < 3) return false;
    for (let p = 1; p < len - 1; p++) {
      let down = false, up = false, ok = true;
      for (let i = 1; i <= p; i++) { if (digits[i] > digits[i - 1]) { ok = false; break; } if (digits[i] < digits[i - 1]) down = true; }
      if (!ok) continue;
      for (let i = p + 1; i < len; i++) { if (digits[i] < digits[i - 1]) { ok = false; break; } if (digits[i] > digits[i - 1]) up = true; }
      if (ok && down && up) return true;
    }
    return false;
  }

  function selfDividing(ctx) {
    if (ctx.n === 0) return false;
    for (const d of ctx.digits) if (d === 0 || ctx.n % d !== 0) return false;
    return true;
  }

  // ---------------------------------------------------------------------------
  // Badge definitions
  // ---------------------------------------------------------------------------
  const BADGES = [];
  const add = (id, category, emoji, name, desc, check) => BADGES.push({ id, category, emoji, name, desc, check });
  const atom = (digit, emoji, name) => add(
    'ATOM_' + digit, 'cyfry', emoji, name, 'Zawiera dokładnie jedną cyfrę „' + digit + '”.',
    (c) => {
      if (c.count[digit] !== 1) return null;
      const positions = [];
      for (let i = 0; i < c.len; i++) if (c.digits[i] === digit) positions.push(i);
      return { positions };
    }
  );

  // --- Cyfry ----------------------------------------------------------------
  atom(1, '💧', 'Wodór (1)');
  atom(2, '🎈', 'Hel (2)');
  atom(3, '🔋', 'Lit (3)');
  atom(4, '💎', 'Beryl (4)');
  atom(5, '🧼', 'Bor (5)');
  atom(6, '✏️', 'Węgiel (6)');
  atom(7, '❄️', 'Azot (7)');
  atom(8, '💨', 'Tlen (8)');
  atom(9, '🦷', 'Fluor (9)');
  add('ATOM_0', 'cyfry', '🕳️', 'Próżnia (0)', 'Zawiera dokładnie jedno zero.', (c) => {
    if (c.count[0] !== 1) return null;
    const positions = [];
    for (let i = 0; i < c.len; i++) if (c.digits[i] === 0) positions.push(i);
    return { positions };
  });
  add('LUCKY_7', 'cyfry', '7️⃣', 'Szczęśliwa siódemka', 'Zawiera gdzieś cyfrę 7.', (c) => {
    if (c.count[7] === 0) return null;
    return { positions: occurrence(c, 7, 3) };
  });
  add('NEIGHBORS', 'cyfry', '🏘️', 'Sąsiedzi', 'Zawiera dwie cyfry różniące się dokładnie o 1.', (c) => {
    for (let i = 0; i < c.len; i++) for (let j = i + 1; j < c.len; j++) {
      if (Math.abs(c.digits[i] - c.digits[j]) === 1) return { positions: [i, j] };
    }
    return null;
  });
  add('NO_ZERO', 'cyfry', '🧿', 'Bez zera', 'Ani jednego zera w zapisie liczby.', (c) => c.count[0] === 0 ? { whole: true } : null);
  add('ALL_DIV3', 'cyfry', '🔺', 'Trójkowe cyfry', 'Każda cyfra jest podzielna przez 3 (0, 3, 6 lub 9).', (c) => {
    if (c.len < 2) return null;
    for (const d of c.digits) if (d % 3 !== 0) return null;
    return { whole: true };
  });
  add('BINARY_DIGITS', 'cyfry', '🤖', 'Binarna dusza', 'Składa się wyłącznie z zer i jedynek.', (c) => {
    if (c.len < 2) return null;
    for (const d of c.digits) if (d !== 0 && d !== 1) return null;
    return { whole: true };
  });
  add('LOW_BALL', 'cyfry', '📉', 'Niskie loty', 'Co najmniej czterocyfrowa liczba z samych cyfr 0–4.', (c) => {
    if (c.len < 4) return null;
    for (const d of c.digits) if (d > 4) return null;
    return { whole: true };
  });
  add('HIGH_ROLLER', 'cyfry', '🤑', 'Wysokie loty', 'Co najmniej czterocyfrowa liczba z samych cyfr 5–9.', (c) => {
    if (c.len < 4) return null;
    for (const d of c.digits) if (d < 5) return null;
    return { whole: true };
  });
  add('HEAVY', 'cyfry', '🧱', 'Ciężar', 'Suma cyfr jest większa niż 45.', (c) => c.sum > 45 ? { whole: true } : null);
  add('FEATHER', 'cyfry', '🪶', 'Piórko', 'Suma cyfr jest mniejsza niż 15.', (c) => c.sum < 15 ? { whole: true } : null);
  add('DISTINCT_2', 'cyfry', '☯️', 'Dualizm', 'Używa dokładnie dwóch różnych cyfr.', (c) => c.distinct === 2 ? { whole: true } : null);
  add('DISTINCT_3', 'cyfry', '⚜️', 'Trójca', 'Używa dokładnie trzech różnych cyfr.', (c) => c.distinct === 3 ? { whole: true } : null);
  add('DISTINCT_4', 'cyfry', '🎻', 'Kwartet cyfr', 'Używa dokładnie czterech różnych cyfr.', (c) => c.distinct === 4 ? { whole: true } : null);
  add('DISTINCT_5', 'cyfry', '🎭', 'Kwintet cyfr', 'Używa dokładnie pięciu różnych cyfr.', (c) => c.distinct === 5 ? { whole: true } : null);
  add('ALL_SAME', 'cyfry', '🥛', 'Monolit', 'Wszystkie cyfry są takie same.', (c) => c.len >= 2 && c.distinct === 1 ? { whole: true } : null);
  add('UNIQUE_DIGITS', 'cyfry', '🥗', 'Unikatowe cyfry', 'Żadna cyfra się nie powtarza.', (c) => c.len >= 2 && c.distinct === c.len ? { whole: true } : null);

  // --- Forma i wzory ---------------------------------------------------------
  add('SIX_DIGITS', 'forma', '🐝', 'Sześć cyfr', 'Liczba ma dokładnie sześć cyfr.', (c) => c.len === 6 ? { whole: true } : null);
  add('FIVE_DIGITS', 'forma', '🖐️', 'Pięć cyfr', 'Liczba ma dokładnie pięć cyfr.', (c) => c.len === 5 ? { whole: true } : null);
  add('FOUR_DIGITS', 'forma', '🍀', 'Cztery cyfry', 'Liczba ma dokładnie cztery cyfry.', (c) => c.len === 4 ? { whole: true } : null);
  add('THREE_DIGITS', 'forma', '🤟', 'Trzy cyfry', 'Liczba ma dokładnie trzy cyfry.', (c) => c.len === 3 ? { whole: true } : null);
  add('TWO_DIGITS', 'forma', '✌️', 'Dwie cyfry', 'Liczba ma dokładnie dwie cyfry.', (c) => c.len === 2 ? { whole: true } : null);
  add('SINGLE_DIGIT', 'forma', '☝️', 'Jedna cyfra', 'Liczba ma tylko jedną cyfrę.', (c) => c.len === 1 ? { whole: true } : null);
  add('EVEN', 'forma', '⚖️', 'Parzysta', 'Dzieli się przez 2.', (c) => c.n % 2 === 0 ? { whole: true } : null);
  add('ODD', 'forma', '🦄', 'Nieparzysta', 'Nie dzieli się przez 2.', (c) => c.n % 2 === 1 ? { whole: true } : null);
  add('LIFTOFF', 'forma', '🚀', 'Start', 'Pierwsza cyfra jest większa od ostatniej.', (c) => c.len >= 2 && c.digits[0] > c.digits[c.len - 1] ? { positions: [0, c.len - 1] } : null);
  add('GROUNDED', 'forma', '⚓', 'Lądowanie', 'Pierwsza cyfra jest mniejsza od ostatniej.', (c) => c.len >= 2 && c.digits[0] < c.digits[c.len - 1] ? { positions: [0, c.len - 1] } : null);
  add('EQUILIBRIUM', 'forma', '🔗', 'Klamra', 'Pierwsza i ostatnia cyfra są takie same.', (c) => c.len >= 2 && c.digits[0] === c.digits[c.len - 1] ? { positions: [0, c.len - 1] } : null);
  add('PAIR', 'forma', '👯', 'Dublet', 'Przynajmniej jedna cyfra powtarza się.', (c) => c.len >= 2 ? multiDigitOccurrence(c, 2, 2) : null);
  add('TRIPS', 'forma', '🎰', 'Trio', 'Przynajmniej jedna cyfra występuje trzy razy.', (c) => multiDigitOccurrence(c, 3, 3));
  add('QUADS', 'forma', '🍀', 'Kwartet', 'Przynajmniej jedna cyfra występuje cztery razy.', (c) => multiDigitOccurrence(c, 4, 4));
  add('FIVE_KIND', 'forma', '🃏', 'Piątka', 'Przynajmniej jedna cyfra występuje pięć razy.', (c) => multiDigitOccurrence(c, 5, 5));
  add('SIX_KIND', 'forma', '🧬', 'Sześć jednakowych', 'Wszystkie sześć cyfr jest takich samych.', (c) => c.len === 6 && c.distinct === 1 ? { whole: true } : null);
  add('TWO_PAIR', 'forma', '👯‍♀️', 'Dwie pary', 'Co najmniej dwie różne cyfry powtarzają się.', (c) => {
    if (c.len < 4) return null;
    let pairs = 0; const pos = [];
    for (let d = 0; d < 10; d++) if (c.count[d] >= 2) { pairs++; pos.push(...occurrence(c, d, 2)); if (pairs === 2) break; }
    return pairs >= 2 ? { positions: pos } : null;
  });
  add('CONTIG_PAIR', 'forma', '🫂', 'Bliźniaki', 'Dwie identyczne cyfry stoją obok siebie.', firstRepeatDigit);
  add('CONTIG_TRIPS', 'forma', '➖', 'Trzy pod rząd', 'Trzy identyczne cyfry stoją obok siebie.', (c) => runOfEqual(c, 3));
  add('CONTIG_QUADS', 'forma', '➖➖', 'Cztery pod rząd', 'Cztery identyczne cyfry stoją obok siebie.', (c) => runOfEqual(c, 4));
  add('HOPSCOTCH', 'forma', '🦘', 'Skoczek', 'Ta sama cyfra wraca po jednym kroku (np. 1?1).', (c) => c.len >= 3 ? hop(c, 2) : null);
  add('DOUBLE_HOP', 'forma', '🦘🦘', 'Podwójny skoczek', 'Ta sama cyfra występuje co drugie miejsce trzy razy (np. 1?1?1).', (c) => c.len >= 5 ? hop(c, 3) : null);
  add('ZIGZAG', 'forma', '⚡', 'Zygzak', 'Każda kolejna cyfra raz rośnie, raz maleje.', (c) => {
    if (c.len < 3) return null;
    let prev = 0;
    for (let i = 1; i < c.len; i++) {
      const diff = c.digits[i] - c.digits[i - 1];
      if (diff === 0) return null;
      const sign = Math.sign(diff);
      if (sign === prev) return null;
      prev = sign;
    }
    return { whole: true };
  });
  add('ASCENSION', 'forma', '📈', 'Rakieta', 'Każda kolejna cyfra jest większa od poprzedniej.', (c) => {
    if (c.len < 2) return null;
    for (let i = 1; i < c.len; i++) if (c.digits[i] <= c.digits[i - 1]) return null;
    return { whole: true };
  });
  add('DECAY', 'forma', '📉', 'Spadek', 'Każda kolejna cyfra jest mniejsza od poprzedniej.', (c) => {
    if (c.len < 2) return null;
    for (let i = 1; i < c.len; i++) if (c.digits[i] >= c.digits[i - 1]) return null;
    return { whole: true };
  });
  add('STEPS_UP', 'forma', '🪜', 'Schody w górę', 'Cyfry nigdy nie maleją, a przynajmniej raz rosną.', (c) => {
    if (c.len < 2) return null;
    let rose = false;
    for (let i = 1; i < c.len; i++) { if (c.digits[i] < c.digits[i - 1]) return null; if (c.digits[i] > c.digits[i - 1]) rose = true; }
    return rose ? { whole: true } : null;
  });
  add('STEPS_DOWN', 'forma', '🛝', 'Schody w dół', 'Cyfry nigdy nie rosną, a przynajmniej raz maleją.', (c) => {
    if (c.len < 2) return null;
    let fell = false;
    for (let i = 1; i < c.len; i++) { if (c.digits[i] > c.digits[i - 1]) return null; if (c.digits[i] < c.digits[i - 1]) fell = true; }
    return fell ? { whole: true } : null;
  });
  add('CASCADE', 'forma', '🌊', 'Kaskada', 'Co najmniej cztery cyfry rosnące dokładnie o 1 (np. 3456).', (c) => c.len >= 4 ? containsRun(c, 4, 1) : null);
  add('WATERFALL', 'forma', '🚿', 'Wodospad', 'Co najmniej cztery cyfry malejące dokładnie o 1 (np. 6543).', (c) => c.len >= 4 ? containsRun(c, 4, -1) : null);
  add('EVEN_SPACING', 'forma', '📏', 'Równy rytm', 'Co najmniej cztery cyfry tworzą ciąg arytmetyczny o niezerowej różnicy.', (c) => {
    if (c.len < 4) return null;
    const step = c.digits[1] - c.digits[0];
    if (step === 0) return null;
    for (let i = 2; i < c.len; i++) if (c.digits[i] - c.digits[i - 1] !== step) return null;
    return { whole: true };
  });
  add('PALINDROME', 'forma', '🪞', 'Palindrom', 'Czyta się tak samo od lewej i od prawej.', (c) => {
    if (c.len < 2) return null;
    for (let i = 0, j = c.len - 1; i < j; i++, j--) if (c.digits[i] !== c.digits[j]) return null;
    return { whole: true };
  });
  add('SANDWICH', 'forma', '🥪', 'Kanapka', 'Pierwsza i ostatnia cyfra są równe, a w środku jest inna cyfra.', (c) => {
    if (c.len < 3 || c.digits[0] !== c.digits[c.len - 1]) return null;
    for (let i = 1; i < c.len - 1; i++) if (c.digits[i] !== c.digits[0]) return { positions: [0, c.len - 1] };
    return null;
  });
  add('ECHO', 'forma', '📣', 'Podwójne uderzenie', 'Pierwsza połowa cyfr powtarza się jako druga.', (c) => {
    if (c.len < 2 || c.len % 2 !== 0) return null;
    const h = c.len / 2;
    for (let i = 0; i < h; i++) if (c.digits[i] !== c.digits[i + h]) return null;
    return { whole: true };
  });
  add('RHYME', 'forma', '🎶', 'Rym', 'Ten sam fragment co najmniej dwóch cyfr pojawia się dwa razy.', repeatedSubstring);
  add('ABAB', 'forma', '🔁', 'Rytm ABAB', 'Liczba składa się z dwóch przeplatających się cyfr (np. 121212).', (c) => {
    if (c.len < 4 || c.len % 2 !== 0) return null;
    if (c.digits[0] === c.digits[1]) return null;
    for (let i = 0; i < c.len; i++) if (c.digits[i] !== c.digits[i % 2]) return null;
    return { whole: true };
  });
  add('MOUNTAIN', 'forma', '🏔️', 'Góra', 'Cyfry rosną do szczytu, a potem opadają.', (c) => mountain(c) ? { whole: true } : null);
  add('VALLEY', 'forma', '🏜️', 'Dolina', 'Cyfry opadają do dna, a potem się wspinają.', (c) => valley(c) ? { whole: true } : null);
  add('BALANCED', 'forma', '⚖️', 'Równowaga cyfr', 'Suma pierwszej połowy cyfr równa się sumie drugiej połowy.', (c) => {
    if (c.len < 2 || c.len % 2 !== 0) return null;
    const h = c.len / 2;
    let a = 0, b = 0;
    for (let i = 0; i < h; i++) { a += c.digits[i]; b += c.digits[i + h]; }
    return a === b ? { whole: true } : null;
  });

  // --- Arytmetyka ------------------------------------------------------------
  add('PRIME', 'arytmetyka', '💎', 'Liczba pierwsza', 'Dzieli się tylko przez 1 i samą siebie.', (c) => isPrime(c.n) ? { whole: true } : null);
  add('PERFECT', 'arytmetyka', '🪄', 'Liczba doskonała', 'Równa sumie swoich dzielników właściwych.', (c) => PERFECT_NUMBERS.has(c.n) ? { whole: true } : null);
  add('SQUARE', 'arytmetyka', '🟦', 'Kwadrat', 'Jest kwadratem liczby całkowitej.', (c) => {
    const r = integerRoot(c.n, 2);
    return r >= 0 ? { whole: true, note: fmt(c.n) + ' = ' + r + '²' } : null;
  });
  add('CUBE', 'arytmetyka', '🧊', 'Sześcian', 'Jest sześcianem liczby całkowitej.', (c) => {
    const r = integerRoot(c.n, 3);
    return r >= 0 ? { whole: true, note: fmt(c.n) + ' = ' + r + '³' } : null;
  });
  add('POWER2', 'arytmetyka', '💾', 'Potęga dwójki', 'To wynik mnożenia przez siebie co najmniej dwóch dwójek.', (c) => {
    if (!POWER_TWO_SET.has(c.n)) return null;
    const k = POWERS_OF_TWO.indexOf(c.n) + 1;
    return { whole: true, note: fmt(c.n) + ' = 2' + sup(k) };
  });
  add('POWER3', 'arytmetyka', '🔺', 'Potęga trójki', 'To wynik mnożenia przez siebie co najmniej dwóch trójek.', (c) => {
    if (!POWER_THREE_SET.has(c.n)) return null;
    const k = POWERS_OF_THREE.indexOf(c.n) + 1;
    return { whole: true, note: fmt(c.n) + ' = 3' + sup(k) };
  });
  add('FACTORIAL', 'arytmetyka', '❗', 'Silnia', 'To iloczyn wszystkich liczb od 1 do pewnej liczby (np. 5! = 120).', (c) => {
    if (!FACTORIAL_SET.has(c.n) || c.n < 2) return null;
    const k = FACTORIAL_SET.get(c.n);
    return { whole: true, note: fmt(c.n) + ' = ' + k + '!' };
  });
  add('FIBONACCI', 'arytmetyka', '🐚', 'Fibonacci', 'Należy do ciągu, w którym każda liczba to suma dwóch poprzednich.', (c) => FIBONACCI_SET.has(c.n) ? { whole: true } : null);
  add('ARMSTRONG', 'arytmetyka', '🏋️', 'Liczba Armstronga', 'Równa sumie swoich cyfr podniesionych do potęgi liczby cyfr.', (c) => {
    if (!ARMSTRONG.has(c.n)) return null;
    const terms = c.digits.map((d) => d + sup(c.len)).join(' + ');
    return { whole: true, note: fmt(c.n) + ' = ' + terms };
  });
  add('HARSHAD', 'arytmetyka', '🤝', 'Liczba Harshada', 'Dzieli się przez sumę swoich cyfr.', (c) => {
    if (c.n === 0 || c.sum === 0 || c.n % c.sum !== 0) return null;
    return { whole: true, note: fmt(c.n) + ' = ' + c.sum + ' × ' + fmt(c.n / c.sum) };
  });
  add('SPY', 'arytmetyka', '🕵️', 'Liczba szpiegowska', 'Suma jej cyfr jest równa ich iloczynowi.', (c) => {
    if (c.n === 0) return null;
    let product = 1;
    for (const d of c.digits) product *= d;
    return product === c.sum ? { whole: true, note: 'suma = iloczyn = ' + c.sum } : null;
  });
  add('SELF_DIVIDING', 'arytmetyka', '🧲', 'Samodzielna', 'Każda jej cyfra (różna od zera) dzieli całą liczbę.', selfDividing);
  add('DIV3', 'arytmetyka', '🔢', 'Podzielna przez 3', 'Dzieli się przez 3.', (c) => {
    if (c.n % 3 !== 0) return null;
    return { whole: true, note: c.n > 0 ? fmt(c.n) + ' = 3 × ' + fmt(c.n / 3) : undefined };
  });
  add('DIV7', 'arytmetyka', '🎰', 'Podzielna przez 7', 'Dzieli się przez 7.', (c) => {
    if (c.n % 7 !== 0) return null;
    return { whole: true, note: c.n > 0 ? fmt(c.n) + ' = 7 × ' + fmt(c.n / 7) : undefined };
  });
  add('DIV11', 'arytmetyka', '🕚', 'Jedenastka', 'Dzieli się przez 11.', (c) => {
    if (c.n % 11 !== 0) return null;
    return { whole: true, note: c.n > 0 ? fmt(c.n) + ' = 11 × ' + fmt(c.n / 11) : undefined };
  });
  add('DIV12', 'arytmetyka', '🍩', 'Tuzin', 'Dzieli się przez 12.', (c) => {
    if (c.n % 12 !== 0) return null;
    return { whole: true, note: c.n > 0 ? fmt(c.n) + ' = 12 × ' + fmt(c.n / 12) : undefined };
  });
  add('SUM21', 'arytmetyka', '♠️', 'Blackjack', 'Suma cyfr wynosi dokładnie 21.', (c) => c.sum === 21 ? { whole: true } : null);
  add('CLEAN', 'arytmetyka', '🧼', 'Okrągła', 'Kończy się na zero.', (c) => c.n % 10 === 0 ? { positions: [c.len - 1] } : null);
  add('ENDS_00', 'arytmetyka', '💯', 'Setka', 'Kończy się na „00”.', (c) => c.s.endsWith('00') ? { positions: [c.len - 2, c.len - 1] } : null);
  add('ENDS_000', 'arytmetyka', '🗓️', 'Tysiąc', 'Kończy się na „000”.', (c) => c.s.endsWith('000') ? { positions: [c.len - 3, c.len - 2, c.len - 1] } : null);
  add('ENDS_25', 'arytmetyka', '🪙', 'Ćwiartka', 'Kończy się na „25”.', (c) => c.s.endsWith('25') ? { positions: [c.len - 2, c.len - 1] } : null);
  add('ENDS_50', 'arytmetyka', '🪙', 'Połówka', 'Kończy się na „50”.', (c) => c.s.endsWith('50') ? { positions: [c.len - 2, c.len - 1] } : null);
  add('ENDS_75', 'arytmetyka', '🕰️', 'Trzy czwarte', 'Kończy się na „75”.', (c) => c.s.endsWith('75') ? { positions: [c.len - 2, c.len - 1] } : null);
  add('ENDS_99', 'arytmetyka', '🎈', 'Tuż przed setką', 'Kończy się na „99”.', (c) => c.s.endsWith('99') ? { positions: [c.len - 2, c.len - 1] } : null);
  add('ENDS_500', 'arytmetyka', '📜', 'Pół tysiąca', 'Kończy się na „500”.', (c) => c.s.endsWith('500') ? { positions: [c.len - 3, c.len - 2, c.len - 1] } : null);
  add('ENDS_5000', 'arytmetyka', '⌛', 'Pół epoki', 'Kończy się na „5000”.', (c) => c.s.endsWith('5000') ? { positions: [c.len - 4, c.len - 3, c.len - 2, c.len - 1] } : null);
  add('COLOSSAL', 'arytmetyka', '🪨', 'Kolos', 'Większa niż 999 000.', (c) => c.n > 999000 ? { whole: true } : null);

  // --- Kultowe ---------------------------------------------------------------
  const exact = (id, emoji, name, value, desc) => add(id, 'kultowe', emoji, name, desc || ('Dokładnie liczba ' + fmt(value) + '.'), (c) => c.n === value ? { whole: true } : null);
  const contains = (id, emoji, name, sub, desc) => add(id, 'kultowe', emoji, name, desc || ('Zawiera ciąg „' + sub + '”.'), (c) => {
    const i = c.s.indexOf(sub);
    return i >= 0 ? { positions: Array.from({ length: sub.length }, (_, k) => i + k) } : null;
  });

  exact('ZERO', '0️⃣', 'Zero', 0, 'Dokładnie liczba 0. Absolutna nicość.');
  exact('ONE', '1️⃣', 'Jeden', 1, 'Dokładnie liczba 1. Jedyna w swoim rodzaju.');
  exact('FORTY_TWO', '🪐', 'Sens życia', 42, 'Dokładnie 42 — odpowiedź na pytanie o życie, wszechświat i wszystko.');
  exact('NICE', '🥵', 'Dokładnie nice', 69, 'Dokładnie 69.');
  exact('ERROR_EXACT', '🧭', 'Dokładnie 404', 404, 'Dokładnie 404 — strona nie znaleziona.');
  exact('BOTANIST_EXACT', '🍁', 'Dokładnie 420', 420, 'Dokładnie 420.');
  exact('DEVIL_EXACT', '🔥', 'Dokładnie 666', 666, 'Dokładnie 666.');
  exact('JACKPOT_EXACT', '🎰', 'Dokładnie 777', 777, 'Dokładnie 777 — potrójna siódemka.');
  exact('EMERGENCY_EXACT', '🚨', 'Dokładnie 911', 911, 'Dokładnie 911 — numer alarmowy.');
  exact('LEET_EXACT', '🕹️', 'Dokładnie 1337', 1337, 'Dokładnie 1337 — klasyczny leet.');
  exact('BIG_BROTHER_EXACT', '📖', 'Dokładnie 1984', 1984, 'Dokładnie 1984 — rok Wielkiego Brata.');
  exact('ONE_MILLION', '🐐', 'Milion', 1000000, 'Dokładnie 1 000 000. Maksymalny możliwy rzut.');

  contains('NICE_ANY', '😏', 'Nice', '69');
  contains('MEANING_ANY', '🌌', 'Sens życia', '42');
  contains('DEVIL_ANY', '😈', 'Diabeł', '666');
  contains('ERROR_ANY', '🚫', 'Błąd 404', '404');
  contains('EMERGENCY_ANY', '🚑', 'Alarm 911', '911');
  contains('BOTANIST_ANY', '🌿', 'Botanik', '420');
  contains('LEET_ANY', '💻', 'Leet', '1337');
  contains('JACKPOT_ANY', '💰', 'Jackpot', '777');
  contains('JACKPOT_FOUR', '🤑', 'Cztery siódemki', '7777');
  contains('SIX_SEVEN', '🫠', 'Sześć-siedem', '67');
  contains('EIGHTY_SIX', '🍽️', 'Wykolejony', '86', 'Zawiera „86” — w slangu restauracyjnym „skończyło się”.');
  contains('DOUBLE_NICE', '🥵', 'Podwójny nice', '6969');
  contains('DOUBLE_MEANING', '🌌', 'Podwójny sens', '4242');
  contains('BRAINROT', '🫠', 'Brainrot', '6767');
  contains('BIG_BROTHER_ANY', '👁️', 'Rok 1984', '1984');
  contains('PI_SLICE', '🥧', 'Plaster π', '314');
  contains('E_SLICE', '📈', 'Plaster e', '271');
  contains('GOLDEN', '🐚', 'Złoty podział', '1618');
  contains('LEGEND_2137', '🪩', 'Legenda 2137', '2137', 'Zawiera „2137” — liczbę legendę polskiego internetu.');
  contains('HELLO', '👋', 'Cześć!', '07734', 'Zawiera „07734” — po obróceniu do góry nogami wita Cię jako HELLO.');
  contains('ROYAL_FLUSH', '👑', 'Poker królewski', '56789', 'Zawiera najwyższy możliwy strit: 56789.');

  // Sequences of three consecutive digits ascending or descending.
  add('SEQUENCE_3', 'kultowe', '🔢', 'Ciąg (3)', 'Zawiera trzy kolejne cyfry rosnące lub malejące o 1.', (c) => c.len >= 3 ? (containsRun(c, 3, 1) || containsRun(c, 3, -1)) : null);
  add('SEQUENCE_4', 'kultowe', '🎚️', 'Ciąg (4)', 'Zawiera cztery kolejne cyfry rosnące lub malejące o 1.', (c) => c.len >= 4 ? (containsRun(c, 4, 1) || containsRun(c, 4, -1)) : null);

  add('PI_EXACT', 'kultowe', '🥧', 'Pi', 'Dokładnie początek liczby π: 314, 3141, 31415 lub 314159.', (c) => CRYSTAL_BALL.has(c.n) ? { whole: true } : null);
  add('E_EXACT', 'kultowe', '📐', 'Liczba e', 'Dokładnie początek liczby e: 271, 2718, 27182 lub 271828.', (c) => EULER.has(c.n) ? { whole: true } : null);
  add('DOUBLE_TROUBLE', 'kultowe', '😂', 'Podwójna dawka', 'Zawiera jednocześnie „69” i „420”.', (c) => {
    const a = c.s.indexOf('69'), b = c.s.indexOf('420');
    if (a < 0 || b < 0) return null;
    const positions = [0, 1, 2, 3, 4].map((k) => a + k).concat([0, 1, 2].map((k) => b + k));
    return { positions: [...new Set(positions)].filter((i) => i < c.len) };
  });
  add('MIRROR_ROYAL', 'kultowe', '🪞', 'Odwrócony poker', 'Zawiera 98765 — strit królewski wspak.', (c) => {
    const i = c.s.indexOf('98765');
    return i >= 0 ? { positions: [i, i + 1, i + 2, i + 3, i + 4] } : null;
  });

  // ---------------------------------------------------------------------------
  // Evaluation
  // ---------------------------------------------------------------------------
  function evaluateBase(n) {
    const ctx = makeCtx(n);
    const matches = [];
    for (let i = 0; i < BADGES.length; i++) {
      const badge = BADGES[i];
      const result = badge.check(ctx);
      if (result) {
        const out = { id: badge.id };
        if (result.positions) out.positions = result.positions;
        if (result.note) out.note = result.note;
        if (result.whole || (!result.positions && !result.note)) out.whole = true;
        matches.push(out);
      }
    }
    return { n, s: ctx.s, matches };
  }

  function badgeRarity(percent) {
    if (percent > 10) return 'common';
    if (percent > 1) return 'uncommon';
    if (percent > 0.1) return 'rare';
    if (percent > 0.01) return 'epic';
    if (percent > 0.001) return 'anomaly';
    return 'mythic';
  }

  return {
    MAX, TOTAL, RARITY_ORDER, NUMBER_RARITY_ORDER, RARITY_LABELS, CATEGORIES,
    BADGES, evaluateBase, badgeRarity, makeCtx, fmt,
    helpers: { isPrime, integerRoot, mountain, valley, selfDividing }
  };
});
