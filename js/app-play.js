/* RNGdle — landing view, roll animation and mini leaderboard components. */
(function () {
  'use strict';
  const A = window.RNGdleApp; if (!A || A.broken) return;
  const { state, social, fmt, escapeHtml, ICONS, BADGE_COUNT, RARITY_LABELS, chipRarity, avatarHTML, plural } = A;

  function renderMiniRow(entry, mode) {
    const metric = mode === 'collection'
      ? { main: fmt(entry.uniqueBadgeCount), sub: 'odznak' }
      : { main: fmt(entry.totalEp), sub: 'EP' };
    const topBadge = entry.best.badges[0];
    const subline = mode === 'collection'
      ? `${fmt(entry.totalEp)} EP · ${countShort(entry.badgeSet.size)}`
      : `${topBadge.emoji} ${escapeHtml(topBadge.name)}`;
    return `<li class="mini-row ${entry.isUser ? 'is-user' : ''}">
      <span class="mini-rank">${entry.rank}</span>
      ${avatarHTML(entry, 'avatar-sm')}
      <span class="mini-who"><span class="mini-name">${escapeHtml(entry.name)}${entry.isUser ? ' <em class="you-tag">TY</em>' : ''}</span><small>${subline}</small></span>
      <span class="mini-metric"><strong>${metric.main}</strong><small>${metric.sub}</small></span>
    </li>`;
  }
  const countShort = (n) => `${fmt(n)} ${plural(n, ['odznaka', 'odznaki', 'odznak'])}`;

  function renderMiniBoard(board, { limit = 5, pinUser = true } = {}) {
    const top = board.entries.slice(0, limit);
    const user = board.userEntry;
    const userInTop = user && top.some((e) => e.isUser);
    let html = `<ol class="mini-board">${top.map((e) => renderMiniRow(e, board.mode)).join('')}</ol>`;
    if (pinUser && user && !userInTop) {
      html += `<div class="mini-pinned-wrap"><span class="mini-pinned-label">Twoje miejsce</span><ol class="mini-board mini-board-user">${renderMiniRow(user, board.mode)}</ol></div>`;
    }
    return html;
  }
  A.renderMiniBoard = renderMiniBoard;

  // ---------------------------------------------------------------------------
  // Landing
  // ---------------------------------------------------------------------------
  A.renderPlay = () => {
    const today = A.todayKey();
    const todayRoll = A.getTodayRoll();
    if (todayRoll) return A.renderResult(todayRoll);
    return renderLanding(today);
  };

  function tickerHTML() {
    const items = [
      'JEDEN RZUT DZIENNIE', `${BADGE_COUNT} ODZNAK DO ZDOBYCIA`, '1 000 001 MOŻLIWYCH LICZB',
      'EP = 100 / PRAWDOPODOBIEŃSTWO', 'PALINDROMY · PIERWSZE · SILNIE', 'KULTOWE 69, 420, 404',
      'TWÓJ WYNIK ZOSTAJE NA URZĄDZENIU'
    ];
    const row = items.map((t) => `<span class="ticker-item">${t}</span><span class="ticker-star" aria-hidden="true">✦</span>`).join('');
    return `<div class="ticker" aria-hidden="true"><div class="ticker-track">${row}${row}</div></div>`;
  }

  function renderMachine() {
    return `<div class="machine" id="roll-machine" aria-label="Automat losujący">
      <div class="machine-top">
        <div class="machine-label"><span class="machine-led" aria-hidden="true"></span> Automat losujący <span class="machine-id">RNG-001</span></div>
        <span class="machine-status" id="machine-status">GOTOWY</span>
      </div>
      <div class="machine-screen">
        <div class="screen-meta"><span>ZAKRES 0 – 1 000 000</span><span>DZIŚ: 0 / 1 RZUT</span></div>
        <div class="digit-row" id="roll-digits" role="img" aria-label="Losowana liczba — gotowy do rzutu">
          <span class="digit-slot is-placeholder">?</span><span class="digit-slot is-placeholder">?</span><span class="digit-slot is-placeholder">?</span><span class="digit-slot is-placeholder">?</span><span class="digit-slot is-placeholder">?</span><span class="digit-slot is-placeholder">?</span>
        </div>
        <div class="screen-foot"><span class="screen-caret">▮</span><span>ENTROPIA: KRYPTOGRAFICZNA</span><span class="screen-coord">52.2297° N</span></div>
      </div>
      <div class="machine-controls">
        <button type="button" class="btn btn-lime btn-roll" id="roll-btn" data-action="roll">
          <span class="roll-btn-label">${ICONS.dice} LOSUJ TERAZ</span>
          <span class="roll-btn-arrow">${ICONS.arrowRight}</span>
        </button>
        <p class="machine-note" id="roll-note">Jeden rzut dziennie. Bez ściemy, bez drugiej szansy.</p>
      </div>
      <div class="machine-footer">
        <span>${ICONS.lock} RNG w Twojej przeglądarce</span><span aria-hidden="true">·</span><span>Wynik zapisuje się lokalnie</span>
      </div>
    </div>`;
  }

  function renderLanding(today) {
    const bestBoard = social.getBoard('today', today, state.rolls, state.profile);
    A.activeBoard = bestBoard;
    A.registerBoard(bestBoard);
    const best = bestBoard.entries[0];
    const stats = social.getCommunityStats(today);
    const badgesTop = best.badges.slice(0, 5);
    const extraBadges = best.badges.length - badgesTop.length;

    const badgePills = badgesTop.map((b) => `<span class="badge-pill rarity-${b.rarity}"><span class="bp-emoji" aria-hidden="true">${b.emoji}</span>${escapeHtml(b.name)}</span>`).join('');
    const top5 = bestBoard.entries.slice(0, 5);

    return `
    <section class="hero" aria-labelledby="hero-title">
      <div class="hero-copy">
        <div class="eyebrow hero-eyebrow reveal"><span class="pulse-dot" aria-hidden="true"></span> Dzienny eksperyment losowy <span class="eyebrow-sep">/</span> ${social.formatDateLong(today)}</div>
        <h1 class="display hero-title" id="hero-title">
          <span class="reveal" style="--i:0">Jeden rzut.</span>
          <span class="reveal" style="--i:1"><span class="hl-sticker">Milion</span></span>
          <span class="reveal" style="--i:2">możliwości.</span>
        </h1>
        <p class="hero-lead reveal" style="--i:3">Codziennie losujemy dla Ciebie jedną liczbę od 0 do 1 000 000. Algorytm rozkłada ją na cyfry, wyłapuje ukryte wzory i zamienia je w odznaki oraz punkty entropii&nbsp;(EP).</p>
        <div class="hero-actions reveal" style="--i:4">
          <button type="button" class="btn btn-lime btn-lg" data-action="roll"><span class="btn-ico">${ICONS.dice}</span> Losuj teraz <span class="btn-ico">${ICONS.arrowRight}</span></button>
          <a class="btn btn-ghost btn-lg" href="#/zasady">Jak to działa?</a>
        </div>
        <dl class="hero-stats reveal" style="--i:5">
          <div><dt>Odznak do odkrycia</dt><dd>${BADGE_COUNT}</dd></div>
          <div><dt>Możliwych liczb</dt><dd>1 000 001</dd></div>
          <div><dt>Rzutów dziś</dt><dd>${fmt(stats.rollsToday)}</dd></div>
        </dl>
      </div>

      <div class="hero-stage reveal" style="--i:2">
        <div class="hero-halo" aria-hidden="true"></div>
        <div class="hero-sticker sticker-a" aria-hidden="true">100% LOSOWO</div>
        <div class="hero-sticker sticker-b" aria-hidden="true">EP = 100 / p</div>
        <span class="hero-doodle doodle-star" aria-hidden="true">✦</span>
        <span class="hero-doodle doodle-ring" aria-hidden="true"></span>
        ${renderMachine()}
      </div>
    </section>

    ${tickerHTML()}

    <section class="section best-section" aria-labelledby="best-title">
      <div class="best-grid">
        <article class="best-card">
          <header class="best-card-head">
            <div>
              <span class="eyebrow">Wynik dnia</span>
              <h2 class="display h3" id="best-title">Dzisiejszy najlepszy rzut</h2>
            </div>
            <span class="date-stamp">${social.formatDateShort(today)}</span>
          </header>
          <div class="best-body">
            <div class="best-number-box" aria-label="Wylosowana liczba ${best.bestNumber}">
              <span class="best-number-label">NUMER DNIA</span>
              <span class="best-number">${fmt(best.bestNumber)}</span>
              <span class="best-number-star" aria-hidden="true">✦</span>
            </div>
            <div class="best-info">
              <div class="best-by">
                ${avatarHTML(best, 'avatar-sm')}
                <span>wylosował(a) <strong>${escapeHtml(best.name)}</strong></span>
                <span class="best-top-chip">TOP ${best.best.topLabel}</span>
              </div>
              <div class="badge-pills best-pills">${badgePills}${extraBadges > 0 ? `<span class="badge-pill badge-pill-more">+${extraBadges} więcej</span>` : ''}</div>
              <div class="best-ep"><span class="best-ep-star" aria-hidden="true">✦</span><strong>${fmt(best.totalEp)}</strong><span>EP</span><span class="best-ep-sep">/</span><span class="best-ep-sub">${best.best.badgeCount} ${plural(best.best.badgeCount, ['odznaka', 'odznaki', 'odznak'])}</span></div>
            </div>
          </div>
          <div class="best-actions">
            <button type="button" class="btn btn-dark" data-action="open-entry" data-entry-id="${escapeHtml(best.id)}">Zobacz cały rozkład ${ICONS.arrowRight}</button>
            <span class="best-footnote">${rarityLabel(best.best.rarity)} · ${fmt(stats.rollsToday)} rzutów dziś</span>
          </div>
        </article>

        <aside class="top5-panel panel">
          <header class="panel-head">
            <div><span class="eyebrow">Na żywo</span><h2 class="display h3">Czołówka dnia</h2></div>
            <a class="text-link" href="#/ranking" data-action="set-board-today">Cały ranking ${ICONS.arrowRight}</a>
          </header>
          <ol class="mini-board">
            ${top5.map((e) => renderMiniRow(Object.assign({}, e, { rank: e.rank }), 'today')).join('')}
          </ol>
          <footer class="top5-footer">
            <span><span class="online-dot" aria-hidden="true"></span> ${fmt(stats.online)} graczy online</span>
            <span>${stats.countries} krajów</span>
          </footer>
        </aside>
      </div>
    </section>

    <section class="section how-section" aria-labelledby="how-title">
      <div class="section-head">
        <span class="eyebrow">Jak to działa</span>
        <h2 class="display h2" id="how-title">Od chaosu do <span class="hl-lav">odznak.</span></h2>
        <p>Trzy kroki. Zero kompromisów. Cała matematyka dzieje się po Twojej stronie ekranu.</p>
      </div>
      <div class="steps-grid">
        <article class="step-card step-lime">
          <div class="step-top"><span class="step-no">01</span><span class="step-emoji" aria-hidden="true">🎲</span></div>
          <span class="step-tag">LOSUJ</span>
          <h3 class="display">Jeden rzut dziennie</h3>
          <p>Klikasz i masz. Kryptograficzny generator wybiera liczbę z przedziału 0–1 000 000. Drugiej szansy dziś nie ma — i dobrze, tak jest ciekawiej.</p>
          <span class="step-doodle" aria-hidden="true">✦</span>
        </article>
        <article class="step-card step-lav">
          <div class="step-top"><span class="step-no">02</span><span class="step-emoji" aria-hidden="true">🔎</span></div>
          <span class="step-tag">ODKRYJ</span>
          <h3 class="display">Algorytm skanuje cyfry</h3>
          <p>${BADGE_COUNT} odznak sprawdza palindromy, liczby pierwsze, silnie, rytmy i kultowe liczby. Każda trafiona odznaka to konkretna porcja EP.</p>
          <span class="step-doodle" aria-hidden="true">⌁</span>
        </article>
        <article class="step-card step-coral">
          <div class="step-top"><span class="step-no">03</span><span class="step-emoji" aria-hidden="true">🏆</span></div>
          <span class="step-tag">KOLEKCJONUJ</span>
          <h3 class="display">Buduj kolekcję i pnij się w górę</h3>
          <p>Rzadsze odznaki są warte więcej EP. Wracaj codziennie, zbieraj unikaty, porównuj wyniki i wskakuj do czołówki rankingu.</p>
          <span class="step-doodle" aria-hidden="true">↗</span>
        </article>
      </div>
    </section>

    <section class="section ep-band-section" aria-labelledby="ep-title">
      <div class="ep-band">
        <div class="ep-band-copy">
          <span class="eyebrow">System punktów</span>
          <h2 class="display h2" id="ep-title">Rzadsze smakuje <span class="hl-lime-dark">lepiej.</span></h2>
          <p>Każda odznaka ma wartość równą stu podzielonym przez swoje prawdopodobieństwo. Im rzadszy wzór, tym więcej punktów entropii zgarniasz.</p>
          <div class="ep-examples">
            <span class="ep-example"><b>35,4%</b> → 282 EP</span>
            <span class="ep-example"><b>0,1%</b> → 100 000 EP</span>
            <span class="ep-example"><b>0,0001%</b> → 100 000 100 EP</span>
          </div>
        </div>
        <div class="ep-formula-card">
          <span class="formula-label">Wzór na EP</span>
          <div class="formula" aria-label="EP równa się sto przez p"><span class="formula-ep">EP</span><span class="formula-eq">=</span><span class="formula-frac"><span>100</span><span>p</span></span></div>
          <p><b>p</b> to szansa na trafienie odznaki. Policzoną dla wszystkich 1 000 001 liczb — bez zgadywania.</p>
        </div>
        <div class="tier-list" aria-label="Progi rzadkości rzutu">
          ${tierRow('mythic', 'TOP 1%', 'Rzadziej niż 1 na 100 rzutów')}
          ${tierRow('anomaly', 'TOP 5%', 'Piątka najrzadszych wyników')}
          ${tierRow('epic', 'TOP 10%', 'Co dziesiąta liczba daje tyle EP')}
          ${tierRow('rare', 'TOP 25%', 'Powyżej trzech czwartych graczy')}
          ${tierRow('uncommon', 'TOP 50%', 'Lepsza połowa wszystkich liczb')}
          ${tierRow('common', 'BOTTOM 50%', 'Codzienny chleb statystyki')}
          ${tierRow('trash', 'BOTTOM 1%', 'Potrzebujesz następnego dnia')}
        </div>
      </div>
    </section>`;
  }
  function rarityLabel(r) { return RARITY_LABELS[r] || r; }
  function tierRow(key, pct, desc) {
    return `<div class="tier-row"><span class="chip rarity-chip rarity-${key}">${RARITY_LABELS[key]}</span><span class="tier-pct">${pct}</span><span class="tier-desc">${desc}</span></div>`;
  }

  // ---------------------------------------------------------------------------
  // Roll animation & result persistence
  // ---------------------------------------------------------------------------
  let rolling = false;
  let rollTimeout = null;
  let shuffleTimer = null;
  let tickTimer = null;
  let pendingNumber = null;
  A.isRolling = () => rolling;

  A.startRoll = () => {
    if (rolling) return;
    const existing = A.getTodayRoll();
    if (existing) {
      A.toast('Dzisiejszy rzut już za Tobą. Kolejny po północy!', 'info');
      if (A.currentRoute() !== 'graj') location.hash = '#/graj';
      return;
    }
    const machine = document.getElementById('roll-machine');
    if (!machine) {
      if (A.currentRoute() !== 'graj') location.hash = '#/graj';
      return;
    }
    rolling = true;
    pendingNumber = social.secureRandomNumber();
    const reduce = A.prefersReducedMotion();
    const duration = reduce ? 320 : 2000;
    const startAt = performance.now();

    const rect = machine.getBoundingClientRect();
    if (rect.top < 8 || rect.bottom > window.innerHeight - 8) {
      machine.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    }
    machine.classList.add('is-rolling');
    const status = document.getElementById('machine-status');
    if (status) status.textContent = 'LOSUJĘ…';
    const note = document.getElementById('roll-note');
    if (note) note.textContent = 'Mieszam entropię. Nie dotykaj niczego, to ważny moment.';
    document.querySelectorAll('[data-action="roll"]').forEach((btn) => { btn.disabled = true; btn.classList.add('is-loading'); });
    const btnLabel = document.querySelector('#roll-btn .roll-btn-label');
    if (btnLabel) btnLabel.innerHTML = `${ICONS.dice} MIESZAM ENTROPÍĘ…`;
    // remove the accidental Turkish dotted I if a browser didn't normalize it — keep clean Polish
    if (btnLabel) btnLabel.innerHTML = `${ICONS.dice} MIESZAM ENTROPIĘ…`;
    const slots = Array.from(document.querySelectorAll('#roll-digits .digit-slot'));
    const digitsEl = document.getElementById('roll-digits');
    if (digitsEl) digitsEl.setAttribute('aria-label', 'Losowanie trwa');

    A.ensureAudio(); A.playStartSound();
    clearInterval(shuffleTimer); clearInterval(tickTimer);
    const stageMessages = ['MIESZAM ENTROPIĘ…', 'SPRAWDZAM CYFRY…', 'PRZESZUKUJĘ ODZNAKI…'];
    shuffleTimer = setInterval(() => {
      const progress = Math.min(1, (performance.now() - startAt) / duration);
      slots.forEach((slot, i) => {
        slot.textContent = String(Math.floor(Math.random() * 10));
        slot.classList.remove('is-placeholder');
        slot.classList.add('is-spinning');
        slot.style.setProperty('--i', i);
      });
      if (status) status.textContent = progress < 0.45 ? stageMessages[0] : progress < 0.8 ? stageMessages[1] : stageMessages[2];
    }, reduce ? 55 : 58);
    if (!reduce) tickTimer = setInterval(() => A.playTickSound(), 84);
    rollTimeout = setTimeout(() => finishRoll(pendingNumber), duration);
  };

  function finishRoll(n) {
    clearInterval(shuffleTimer); clearInterval(tickTimer); clearTimeout(rollTimeout);
    shuffleTimer = tickTimer = rollTimeout = null;
    if (!rolling) return;
    rolling = false; pendingNumber = null;
    const today = A.todayKey();
    const result = social.evaluateNumber(n);
    state.rolls = state.rolls.filter((r) => r.dateKey !== today);
    state.rolls.push({ dateKey: today, n, ts: Date.now() });
    A.saveState();
    if (state.settings.sound) A.playWinSound(result.rarity);
    if (A.currentRoute() === 'graj') {
      A.renderRoute({ afterRoll: true, scrollTop: true });
      A.launchConfetti(result.rarity);
    } else {
      A.toast('Rzut gotowy! Wynik czeka w zakładce Graj.', 'success');
    }
  }

  A.runResultAnimations = () => {
    const el = A.app.querySelector('.ep-value[data-countup]');
    if (!el) return;
    const target = Number(el.dataset.countup);
    if (!Number.isFinite(target) || A.prefersReducedMotion()) { el.textContent = fmt(target); return; }
    const duration = 950; const start = performance.now();
    function step(now) {
      if (!el.isConnected) return;
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = fmt(Math.round(target * eased));
      if (t < 1) requestAnimationFrame(step); else el.textContent = fmt(target);
    }
    requestAnimationFrame(step);
  };
})();
