// Assemble la page : enseigne, Lecture, finitions, tirage photo, fiches projet, menu.
(() => {
  const $ = (s, root = document) => root.querySelector(s);
  const { el, clamp } = window.Desk;
  const { tracks } = window.CONFIG;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- L'enseigne ---------- */
  const host = $('#sign');
  const sign = new Sign(host, { line: 'JULIEN ROULLET', stacked: ['JULIEN', 'ROULLET'], spill: $('#spill') });
  host.classList.add('is-lit');
  sign.resize();
  let boot = reduced ? 1 : 0;              // à l'allumage, un balayage des VU-mètres, une seule fois
  let mix = reduced ? 0 : 1, quiet = 0;
  let levels = new Float32Array(sign.total);
  const ease = (x) => 1 - (1 - clamp(x, 0, 1)) ** 3;
  if (!reduced) sign.setMix(1);
  Ticker.add((dt) => {
    if (levels.length !== sign.total) levels = new Float32Array(sign.total);
    const n = sign.total, playing = Player.state.playing && Player.running;
    if (boot < 1) {
      boot = Math.min(1, boot + dt / 1.5);
      for (let i = 0; i < n; i++) levels[i] = ease((boot - 0.1 - (i / n) * 0.42) / 0.26);
      if (boot > 0.8) mix = Math.max(0, 1 - (boot - 0.8) / 0.2);
      sign.setMix(mix);
      sign.update(levels, dt);
      return true;
    }
    if (playing) { quiet = 0; Player.spectrum(n, levels); mix = Math.min(1, mix + dt * 5); }
    else { quiet += dt; levels.fill(0); if (quiet > 0.7) mix = Math.max(0, mix - dt * 2.2); }
    sign.setMix(mix);
    const bell = sign.update(levels, dt);
    return playing || mix > 0 || bell;
  });
  if (matchMedia('(hover: hover)').matches && !reduced) {
    host.addEventListener('pointermove', (e) => { const r = host.getBoundingClientRect(); sign.point(e.clientX - r.left, e.clientY - r.top); Ticker.wake(); });
    host.addEventListener('pointerleave', () => { sign.point(null); Ticker.wake(); });
  }

  Desk.onAccent(() => sign.recolor());
  $('.nav__logo').innerHTML = Sign.svg('JR');

  /* ---------- Lecture ---------- */
  const playKeys = [$('#play'), $('#nav-play')];
  playKeys.forEach((b) => b.addEventListener('click', () => Player.toggle()));
  const navMeter = new Desk.Meter($('#nav-vu'), { channels: 2, horizontal: true, seg: 3, gap: 2 });
  Ticker.add((dt) => {
    const moving = navMeter.update(Player.running ? Player.masterLevels() : [-60, -60], dt);
    return Player.running || moving;
  });

  /* ---------- Solo : l'enseigne change de nom et la fiche du projet s'affiche ---------- */
  const side = $('.desk__side'), sheet = $('#sheet');
  const isWeb = (href) => /^https?:/.test(href);
  function fillSheet(t) {
    const links = t.links.map(([text, href], i) => {
      const a = el('a', i ? 'btn' : 'btn btn--lit', text);
      a.href = href;
      if (isWeb(href) && !/\.exe$/.test(href)) { a.target = '_blank'; a.rel = 'noopener'; }
      return a;
    });
    const back = el('button', 'btn', 'Quitter le solo');
    back.type = 'button';
    back.addEventListener('click', () => Player.setSolo(null));
    sheet.replaceChildren(
      el('h2', '', t.name), el('p', 'sheet__text', t.text), el('p', '', t.mix), el('p', '', `Écrit en ${t.stack}.`),
      el('p', 'who__links', ...links, back));
  }
  Player.on((what) => {
    if (what === 'playing') {
      const on = Player.state.playing;
      playKeys.forEach((b) => b.setAttribute('aria-pressed', on));
      $('.play__text').textContent = $('.nav__play-text').textContent = on ? 'Pause' : 'Lecture';
      Ticker.wake();
    }
    if (what === 'solo') {
      const t = tracks.find((x) => x.id === Player.state.solo);
      side.classList.toggle('is-solo', !!t);
      sheet.hidden = !t;
      if (t) fillSheet(t);
      sign.show(t ? t.sign : null);
      Ticker.wake();
    }
  });

  // Le terminal peut écrire sur l'enseigne : « affiche BONJOUR »
  document.addEventListener('sign', (e) => { sign.show(Sign.columnsOf(e.detail || '').length ? e.detail : null); Ticker.wake(); });

  /* ---------- Finitions ---------- */
  const root = document.documentElement;
  const radios = [...document.querySelectorAll('#finish input')];
  const setFinish = (name) => {
    if (name === 'bleu') delete root.dataset.finish; else root.dataset.finish = name;
    radios.forEach((r) => { r.checked = r.value === name; });
    try { localStorage.setItem('finition', name); } catch (e) {}
  };
  setFinish(radios.some((r) => r.value === root.dataset.finish) ? root.dataset.finish : 'bleu');
  radios.forEach((r) => r.addEventListener('change', () => setFinish(r.value)));

  /* ---------- Le tirage photo : l'avatar se change en photo, case par case ---------- */
  (() => {
    const print = $('#print'), canvas = $('.print__photo'), g = canvas.getContext('2d');
    const GRID = 12, CELL = canvas.width / GRID, TIME = 420;
    const cells = Array.from({ length: GRID * GRID }, (_, i) => i);
    const photo = new Image();
    let on = false, shown = 0, order = cells;
    const shuffle = () => { order = cells.slice(); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; } };
    const paint = (i, show) => {
      const x = (order[i] % GRID) * CELL, y = Math.floor(order[i] / GRID) * CELL;
      if (show) g.drawImage(photo, x, y, CELL, CELL, x, y, CELL, CELL); else g.clearRect(x, y, CELL, CELL);
    };
    const job = (dt) => {
      const step = reduced ? cells.length : Math.max(1, Math.round((dt * 1000 * cells.length) / TIME));
      for (let k = 0; k < step; k++) {
        if (on && shown < cells.length) paint(shown++, true);
        else if (!on && shown > 0) paint(--shown, false);
      }
      const busy = on ? shown < cells.length : shown > 0;
      if (!busy) Ticker.remove(job);
      return busy;
    };
    const set = (v) => {
      if (v === on) return;
      on = v;
      print.setAttribute('aria-pressed', on);
      if (!photo.src) photo.src = 'assets/photo.webp';
      photo.decode().then(() => { if (shown === 0) shuffle(); Ticker.add(job); }).catch(() => {});
    };
    if (matchMedia('(hover: hover)').matches) {
      print.addEventListener('pointerenter', () => set(true));
      print.addEventListener('pointerleave', () => set(false));
      print.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); set(!on); } });
    } else print.addEventListener('click', () => set(!on));
  })();

  /* ---------- Menu (petits écrans) et section en cours ---------- */
  const menu = $('#menu'), toggle = $('#menu-toggle');
  const openMenu = (v) => { menu.classList.toggle('is-open', v); toggle.setAttribute('aria-expanded', v); toggle.textContent = v ? 'Fermer' : 'Menu'; };
  toggle.addEventListener('click', () => openMenu(!menu.classList.contains('is-open')));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) openMenu(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.classList.contains('is-open')) { openMenu(false); toggle.focus(); } });

  // La section qui traverse le milieu de l'écran est soulignée dans le menu.
  const links = new Map([...menu.querySelectorAll('a')].map((a) => [a.hash.slice(1), a]));
  const seen = new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting }) => {
    const a = links.get(target.id);
    if (isIntersecting) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
  }), { rootMargin: '-50% 0px -50% 0px' });
  links.forEach((_, id) => { const section = document.getElementById(id); if (section) seen.observe(section); });
})();
