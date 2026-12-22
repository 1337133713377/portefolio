// La console : loi de fader et VU-mètres repris de REKA, tranches jouables, Lecture, Solo et fiches projet.
(() => {
  /* ---------- Une seule boucle d'animation pour toute la page ; elle s'endort quand plus rien ne bouge ---------- */
  const jobs = new Set();
  let frameId = 0, last = 0;
  const frame = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    let alive = false;
    jobs.forEach((job) => {
      try { if (job(dt, now)) alive = true; }
      catch (e) { jobs.delete(job); console.error(e); }       // une animation en panne n'arrête pas les autres
    });
    frameId = alive ? requestAnimationFrame(frame) : 0;
  };
  const wake = () => { if (!frameId) { last = performance.now(); frameId = requestAnimationFrame(frame); } };
  // job(dt, now) renvoie true tant qu'il a encore quelque chose à animer
  window.Ticker = { add(job) { jobs.add(job); wake(); }, remove: (job) => jobs.delete(job), wake };

  /* ---------- Loi de fader de REKA : dB → position, 0 en haut de la course, 1 en bas ---------- */
  const TAPER = [[12, 0], [6, 0.075], [0, 0.15], [-6, 0.279], [-12, 0.386], [-24, 0.557], [-48, 0.77], [-60, 1]];
  const MARKS = [12, 6, 0, -6, -12, -24, -48];
  const lerp = (x, x0, y0, x1, y1) => y0 + ((x - x0) * (y1 - y0)) / (x1 - x0);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const posOf = (db) => {
    const d = clamp(db, -60, 12);
    for (let i = 1; i < TAPER.length; i++) if (d >= TAPER[i][0]) return lerp(d, TAPER[i - 1][0], TAPER[i - 1][1], TAPER[i][0], TAPER[i][1]);
    return 1;
  };
  const dbOf = (pos) => {
    const p = clamp(pos, 0, 1);
    for (let i = 1; i < TAPER.length; i++) if (p <= TAPER[i][1]) return lerp(p, TAPER[i - 1][1], TAPER[i - 1][0], TAPER[i][1], TAPER[i][0]);
    return -60;
  };
  const fmt = (db) => {
    if (db <= -60) return '−∞';
    const v = Math.abs(db).toFixed(1).replace('.', ',');
    return (v === '0,0' ? '' : db < 0 ? '−' : '+') + v;
  };

  /* ---------- VU-mètre : mêmes segments, mêmes couleurs et même balistique que dans REKA ---------- */
  const RELEASE = 26, HOLD = 1.2, FALL = 20, CLIP = -0.1, CLIP_HOLD = 1.5;
  const meters = new Set();
  // Un VU-mètre hors de l'écran continue de vivre, mais ne se dessine plus.
  const visible = new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting }) => {
    const m = target.meter;
    m.seen = isIntersecting;
    if (m.seen) m.draw();
  }), { rootMargin: '60px' });
  class Meter {
    // channels : nombre de barres ; horizontal : couché (barre des tâches, navigation) ; seg : pas d'un segment, en px
    constructor(canvas, { channels = 1, horizontal = false, seg = 3, gap = 2 } = {}) {
      Object.assign(this, { canvas, channels, horizontal, seg, gap, seen: true });
      this.g = canvas.getContext('2d');
      this.ch = Array.from({ length: channels }, () => ({ level: -60, peak: -60, hold: 0, clip: 0 }));
      canvas.meter = this;
      new ResizeObserver(() => { this.size(); this.draw(); }).observe(canvas);
      visible.observe(canvas);
      this.size();
      meters.add(this);
    }
    // Les segments sont peints une fois pour toutes (éteints, allumés) ; l'animation ne fait que découper ces deux calques.
    size() {
      const r = this.canvas.getBoundingClientRect(), dpr = Math.min(3, devicePixelRatio || 1), { channels, horizontal } = this;
      const w = this.w = this.canvas.width = Math.max(1, Math.round(r.width * dpr));
      const h = this.h = this.canvas.height = Math.max(1, Math.round(r.height * dpr));
      this.px = Math.round(dpr);
      this.step = Math.max(2, Math.round(this.seg * dpr));
      const lit = Math.max(1, this.step - this.px), gap = Math.round(this.gap * dpr);
      const length = horizontal ? w : h, thick = ((horizontal ? h : w) - gap * (channels - 1)) / channels;
      this.count = Math.floor(length / this.step);
      this.rows = Array.from({ length: channels }, (_, i) => [Math.round(i * (thick + gap)), Math.max(1, Math.round(thick))]);
      const layer = (alpha) => {
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        const g = c.getContext('2d'), grad = horizontal ? g.createLinearGradient(0, 0, w, 0) : g.createLinearGradient(0, h, 0, 0);
        window.VU_STOPS.forEach(([p, color]) => grad.addColorStop(p, color));
        g.fillStyle = grad; g.globalAlpha = alpha;
        this.rows.forEach(([off, t]) => { for (let s = 0; s < this.count; s++) { if (horizontal) g.fillRect(s * this.step, off, lit, t); else g.fillRect(off, h - (s + 1) * this.step + (this.step - lit), t, lit); } });
        return c;
      };
      this.off = layer(0.17); this.on = layer(1);
    }
    // renvoie true tant que l'aiguille n'est pas revenue au repos
    update(levels, dt) {
      let moving = false;
      this.ch.forEach((c, i) => {
        const v = levels[i];
        c.level = v > c.level ? v : Math.max(v, c.level - RELEASE * dt);
        if (v >= c.peak) { c.peak = v; c.hold = HOLD; } else if ((c.hold -= dt) < 0) c.peak = Math.max(c.level, c.peak - FALL * dt);
        if (v >= CLIP) c.clip = CLIP_HOLD; else c.clip = Math.max(0, c.clip - dt);
        if (c.level > -59.5 || c.peak > -59.5) moving = true;
      });
      if (this.seen) this.draw();
      return moving;
    }
    draw() {
      const { g, w, h, step, count, px, horizontal } = this;
      // rien n'a bougé d'un segment : inutile de redessiner
      const now = this.ch.map((c) => [Math.round((1 - posOf(c.level)) * count), c.peak > -58 ? Math.round((1 - posOf(c.peak)) * count) : 0, c.clip > 0 ? 1 : 0]);
      const key = now.join(';');
      if (key === this.key && this.layer === this.on) return;
      this.key = key; this.layer = this.on;
      g.clearRect(0, 0, w, h);
      g.drawImage(this.off, 0, 0);
      const cut = (from, n, off, t) => {
        if (n <= 0) return;
        const x = horizontal ? from * step : off, y = horizontal ? off : h - (from + n) * step, cw = horizontal ? n * step : t, ch = horizontal ? t : n * step;
        g.drawImage(this.on, x, y, cw, ch, x, y, cw, ch);
      };
      now.forEach(([on, peak, clip], i) => {
        const [off, t] = this.rows[i];
        cut(0, on, off, t);
        if (peak > on) cut(peak - 1, 1, off, t);
        if (clip) { g.fillStyle = '#ff5a5a'; if (horizontal) g.fillRect(w - 2 * px, off, 2 * px, t); else g.fillRect(off, 0, t, 2 * px); }
      });
    }
  }

  // Couleur des niveaux bas : celle du thème REKA choisi. L'enseigne la reprend aussi (voir js/main.js).
  const recolor = [];
  const setAccent = (color) => {
    window.VU_STOPS[0][1] = window.VU_STOPS[1][1] = color;
    document.documentElement.style.setProperty('--vu', color);
    meters.forEach((m) => { m.size(); m.draw(); });
    recolor.forEach((cb) => cb(color));
  };

  /* ---------- Fader ---------- */
  // Petit constructeur d'éléments ; met les espaces insécables de la ponctuation française au passage.
  const nbsp = (s) => s.replace(/ ([:;!?])(?=\s|$)/g, '\u00a0$1');
  const el = (tag, cls, ...kids) => { const n = document.createElement(tag); if (cls) n.className = cls; n.append(...kids.map((k) => (typeof k === 'string' ? nbsp(k) : k))); return n; };

  // Un fader accessible : glisser (Maj = précis), molette, flèches, double-clic = 0 dB.
  function makeFader({ label, value, home = 0, onInput }) {
    const node = el('div', 'fader');
    const slot = el('span', 'fader__slot'), cap = el('span', 'fader__cap');
    const scale = el('span', 'fader__scale');
    scale.setAttribute('aria-hidden', 'true');
    MARKS.forEach((m) => {
      const t = el('i', m === 0 ? 'is-zero' : '');
      t.style.setProperty('--at', posOf(m));
      t.append(el('b', '', m > 0 ? '+' + m : m === 0 ? '0' : '−' + -m));
      scale.append(t);
    });
    node.append(scale, slot, cap);
    Object.entries({ role: 'slider', tabindex: 0, 'aria-orientation': 'vertical', 'aria-label': label, 'aria-valuemin': -60, 'aria-valuemax': 12 }).forEach(([k, v]) => node.setAttribute(k, v));

    let db = value;
    const render = () => {
      node.style.setProperty('--at', posOf(db).toFixed(4));
      node.setAttribute('aria-valuenow', db.toFixed(1));
      node.setAttribute('aria-valuetext', db <= -60 ? 'coupé' : `${fmt(db)} décibels`);
    };
    const set = (v, notify = true) => {
      const next = Math.round(clamp(v, -60, 12) * 10) / 10;
      if (next === db) return;
      db = next;
      render();
      if (notify) onInput(db);
    };
    render();

    const track = () => { const r = slot.getBoundingClientRect(); return { top: r.top, h: r.height }; };
    let drag = null;
    node.addEventListener('pointerdown', (e) => {
      if (e.button || !e.isPrimary) return;
      const onCap = e.target === cap;
      if (e.pointerType !== 'mouse' && !onCap) return;      // au doigt, seul le capuchon s'attrape : la page reste défilable
      e.preventDefault();
      node.focus({ preventScroll: true });
      if (!onCap) set(dbOf((e.clientY - track().top) / track().h));
      node.setPointerCapture(e.pointerId);
      drag = { y: e.clientY, pos: posOf(db) };
      node.classList.add('is-held');
    });
    node.addEventListener('pointermove', (e) => {
      if (!drag) return;
      drag.pos = clamp(drag.pos + ((e.clientY - drag.y) / track().h) * (e.shiftKey ? 0.25 : 1), 0, 1);
      drag.y = e.clientY;
      set(dbOf(drag.pos));
    });
    const drop = () => { drag = null; node.classList.remove('is-held'); };
    node.addEventListener('pointerup', drop);
    node.addEventListener('pointercancel', drop);
    node.addEventListener('dblclick', () => set(home));
    node.addEventListener('wheel', (e) => {
      if (document.activeElement !== node) return;           // sinon, on piégerait le défilement de la page
      e.preventDefault();
      set(db + (e.deltaY < 0 ? 0.5 : -0.5));
    }, { passive: false });
    node.addEventListener('keydown', (e) => {
      const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 6, PageDown: -6 }[e.key];
      if (d) set(db + d * (e.shiftKey ? 0.1 : 1));
      else if (e.key === 'Home') set(12);
      else if (e.key === 'End') set(-60);
      else return;
      e.preventDefault();
    });
    return { node, cap, set, get value() { return db; } };
  }

  window.Desk = { posOf, dbOf, fmt, Meter, makeFader, el, clamp, nbsp, setAccent, onAccent: (cb) => recolor.push(cb) };

  /* ---------- La console du haut de page ---------- */
  const { tracks, master } = window.CONFIG;
  const Player = window.Player;
  tracks.forEach((t) => Player.setGain(t.id, t.db));
  Player.setMaster(master);

  const root = document.getElementById('mixer');
  if (!root) return;

  const key = (cls, text, label, onClick) => {
    const b = el('button', 'key ' + cls, el('span', 'key__led'), el('span', 'key__text', text));
    b.type = 'button';
    b.setAttribute('aria-label', label);
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', onClick);
    return b;
  };
  const setSolo = (id) => Player.setSolo(Player.state.solo === id ? null : id);

  const strips = tracks.map((t) => {
    const strip = el('div', 'strip');
    strip.style.setProperty('--cap', t.cap);
    strip.dataset.track = t.id;
    strip.setAttribute('role', 'group');
    strip.setAttribute('aria-label', `${t.name}, ${t.instrument.toLowerCase()}`);
    const solo = key('key--solo', 'Solo', `Solo, ${t.name}`, () => setSolo(t.id));
    const mute = key('key--mute', 'Muet', `Muet, ${t.name}`, () => Player.setMute(t.id, !Player.state.mute[t.id]));
    const db = el('span', 'lcd', fmt(t.db));
    db.setAttribute('aria-hidden', 'true');
    const fader = makeFader({ label: `Volume, ${t.name}`, value: t.db, home: t.db, onInput: (v) => Player.setGain(t.id, v) });
    const vu = el('canvas', 'vu');
    const name = el('button', 'strip__name', t.tape);
    name.type = 'button';
    name.setAttribute('aria-label', `${t.tape}, voir la fiche${t.tape === t.name ? '' : ` de ${t.name}`}`);
    name.addEventListener('click', () => setSolo(t.id));
    strip.append(el('p', 'strip__inst', t.instrument), solo, mute, db, el('div', 'strip__run', fader.node, vu), name);
    return { t, strip, solo, mute, db, fader, name, meter: null, vu };
  });

  // Tranche Master
  const mStrip = el('div', 'strip strip--master');
  mStrip.setAttribute('role', 'group');
  mStrip.setAttribute('aria-label', 'Master');
  const mDb = el('span', 'lcd', fmt(master));
  mDb.setAttribute('aria-hidden', 'true');
  const mFader = makeFader({ label: 'Volume général', value: master, home: master, onInput: (v) => Player.setMaster(v) });
  const mVu = el('canvas', 'vu vu--stereo');
  const reset = el('button', 'key key--reset', 'Réinitialiser');
  reset.type = 'button';
  reset.addEventListener('click', () => {
    Player.setSolo(null);
    tracks.forEach((t) => { Player.setMute(t.id, false); Player.setGain(t.id, t.db); });
    Player.setMaster(master);
  });
  mStrip.append(el('p', 'strip__inst', 'Master'), reset, mDb, el('div', 'strip__run', mFader.node, mVu));

  const tape = el('span', 'mixer__tape');
  tape.setAttribute('aria-hidden', 'true');
  root.append(el('div', 'mixer__strips', tape, ...strips.map((s) => s.strip)), mStrip);

  strips.forEach((s) => { s.meter = new Meter(s.vu); });
  const mMeter = new Meter(mVu, { channels: 2 });
  Ticker.add((dt) => {
    const on = Player.running;
    let moving = false;
    strips.forEach((s) => { if (s.meter.update([on ? Player.level(s.t.id) : -60], dt)) moving = true; });
    if (mMeter.update(on ? Player.masterLevels() : [-60, -60], dt)) moving = true;
    return on || moving;
  });

  Player.on((what) => {
    const { state } = Player;
    if (what === 'playing') Ticker.wake();
    strips.forEach((s) => {
      const muted = state.mute[s.t.id], solo = state.solo === s.t.id;
      s.solo.setAttribute('aria-pressed', solo);
      s.mute.setAttribute('aria-pressed', muted);
      s.strip.classList.toggle('is-solo', solo);
      s.strip.classList.toggle('is-off', muted || (!!state.solo && !solo));
      s.fader.set(state.gain[s.t.id], false);
      s.db.textContent = fmt(state.gain[s.t.id]);
    });
    mFader.set(state.master, false);
    mDb.textContent = fmt(state.master);
  });
})();
