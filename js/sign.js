// L'enseigne : un afficheur à LED dont chaque lettre est faite de barres de VU-mètre.
// Au repos les lettres sont allumées en blanc ; quand le morceau joue, chaque colonne
// monte et descend avec sa bande de fréquences (graves à gauche, aigus à droite).
(() => {
  // Chaque lettre = une liste de colonnes. Une colonne = une liste d'intervalles [haut, bas], 0 en haut, 1 en bas.
  const T = 0.16;                       // épaisseur des traits horizontaux
  const FULL = [[0, 1]];
  const TOP = [0, T], MID = [0.42, 0.58], BOT = [1 - T, 1];
  const OUT = [[0.07, 0.93]], IN = [[0.02, 0.98]];   // montants arrondis (extérieur, intérieur)
  const BARS = [TOP, MID, BOT];
  const GLYPHS = {
    A: [[[0.07, 1]], [[0.02, 1]], [TOP, [0.54, 0.7]], [TOP, [0.54, 0.7]], [[0.02, 1]], [[0.07, 1]]],
    B: [FULL, FULL, BARS, BARS, IN, [[0.07, 0.44], [0.55, 0.93]]],
    C: [OUT, IN, [TOP, BOT], [TOP, BOT], [[0.02, 0.3], [0.7, 0.98]], [[0.07, 0.3], [0.7, 0.93]]],
    D: [FULL, FULL, [TOP, BOT], [TOP, BOT], [[0.03, 0.97]], [[0.1, 0.9]]],
    E: [FULL, FULL, BARS, BARS, [TOP, BOT]],
    F: [FULL, FULL, [TOP, MID], [TOP, MID], [TOP]],
    G: [OUT, IN, [TOP, BOT], [TOP, [0.48, 0.64], BOT], [[0.02, 0.28], [0.48, 0.98]], [[0.07, 0.28], [0.48, 0.93]]],
    H: [FULL, FULL, [MID], [MID], FULL, FULL],
    I: [FULL, FULL],
    J: [[[0.68, 0.93]], [[0.68, 0.98]], [BOT], [[0, 0.98]], [[0, 0.93]]],
    K: [FULL, FULL, [[0.36, 0.64]], [[0.24, 0.76]], [[0.08, 0.42], [0.58, 0.92]], [[0, 0.26], [0.74, 1]]],
    L: [FULL, FULL, [BOT], [BOT], [BOT]],
    M: [FULL, FULL, [[0.06, 0.4]], [[0.24, 0.58]], [[0.24, 0.58]], [[0.06, 0.4]], FULL, FULL],
    N: [FULL, FULL, [[0.06, 0.36]], [[0.32, 0.66]], [[0.62, 0.94]], FULL, FULL],
    O: [OUT, IN, [TOP, BOT], [TOP, BOT], IN, OUT],
    P: [FULL, FULL, [TOP, [0.48, 0.64]], [TOP, [0.48, 0.64]], [[0.02, 0.62]], [[0.07, 0.57]]],
    Q: [OUT, IN, [TOP, BOT], [TOP, [0.66, 1]], [[0.02, 1]], [[0.07, 1]]],
    R: [FULL, FULL, [TOP, [0.46, 0.62]], [TOP, [0.46, 0.76]], [[0.02, 0.9]], [[0.07, 0.53], [0.72, 1]]],
    S: [[[0.07, 0.5], [0.72, 0.93]], [[0.02, 0.56], [0.72, 0.98]], BARS, BARS, [[0.02, 0.28], [0.44, 0.98]], [[0.07, 0.28], [0.5, 0.93]]],
    T: [[TOP], [TOP], FULL, FULL, [TOP], [TOP]],
    U: [[[0, 0.93]], [[0, 0.98]], [BOT], [BOT], [[0, 0.98]], [[0, 0.93]]],
    V: [[[0, 0.55]], [[0, 0.8]], [[0.55, 1]], [[0.55, 1]], [[0, 0.8]], [[0, 0.55]]],
    W: [FULL, FULL, [[0.6, 0.94]], [[0.42, 0.76]], [[0.42, 0.76]], [[0.6, 0.94]], FULL, FULL],
    X: [[[0, 0.3], [0.7, 1]], [[0, 0.44], [0.56, 1]], [[0.3, 0.7]], [[0.3, 0.7]], [[0, 0.44], [0.56, 1]], [[0, 0.3], [0.7, 1]]],
    Y: [[[0, 0.4]], [[0, 0.54]], [[0.4, 1]], [[0.4, 1]], [[0, 0.54]], [[0, 0.4]]],
    Z: [[TOP, [0.74, 1]], [TOP, [0.62, 1]], [TOP, [0.48, 0.78], BOT], [TOP, [0.22, 0.52], BOT], [[0, 0.38], BOT], [[0, 0.26], BOT]],
    0: [OUT, IN, [TOP, BOT], [TOP, BOT], IN, OUT],
    1: [[[0.12, 0.28]], FULL, FULL],
    2: [[[0.07, 0.28], [0.66, 1]], [[0.02, 0.28], [0.58, 1]], [TOP, [0.5, 0.76], BOT], [TOP, [0.44, 0.68], BOT], [[0.02, 0.62], BOT], [[0.07, 0.54], BOT]],
    3: [[[0.07, 0.28], [0.72, 0.93]], [[0.02, 0.28], [0.72, 0.98]], BARS, BARS, IN, [[0.07, 0.44], [0.55, 0.93]]],
    4: [[[0.4, 0.78]], [[0.22, 0.78]], [[0.05, 0.42], [0.62, 0.78]], FULL, FULL, [[0.62, 0.78]]],
    5: [[[0, 0.54], [0.72, 0.93]], [[0, 0.54], [0.72, 0.98]], [TOP, [0.38, 0.54], BOT], [TOP, [0.38, 0.54], BOT], [TOP, [0.4, 0.98]], [TOP, [0.46, 0.93]]],
    6: [OUT, IN, BARS, BARS, [[0.02, 0.24], [0.44, 0.98]], [[0.07, 0.24], [0.5, 0.93]]],
    7: [[TOP], [TOP], [TOP, [0.58, 1]], [TOP, [0.34, 1]], [[0, 0.66]], [[0, 0.4]]],
    8: [[[0.07, 0.44], [0.55, 0.93]], IN, BARS, BARS, IN, [[0.07, 0.44], [0.55, 0.93]]],
    9: [[[0.07, 0.5], [0.76, 0.93]], [[0.02, 0.56], [0.76, 0.98]], BARS, BARS, IN, OUT],
    _: [[BOT], [BOT], [BOT], [BOT]],
    '.': [[BOT], [BOT]],
    '-': [[MID], [MID], [MID], [MID]],
    '!': [[[0, 0.68], BOT], [[0, 0.68], BOT]],
    '?': [[[0.07, 0.3]], [[0.02, 0.3]], [TOP, [0.5, 0.68], BOT], [TOP, [0.42, 0.68], BOT], [[0.02, 0.56]], [[0.07, 0.5]]],
    ' ': [[], [], []],
  };

  // Les couleurs suivent celles des VU-mètres de REKA : bleu jusqu'à -18 dB, jaune de -9 à -3 dB, rouge au-delà.
  const VU_STOPS = [[0, '#2f74ec'], [0.528, '#3b82f6'], [0.667, '#facc15'], [0.785, '#facc15'], [0.818, '#ef4444'], [1, '#ef4444']];

  // extra : colonnes éteintes ajoutées à l'espace entre les mots, pour caler le texte sur toute la largeur
  const columnsOf = (text, extra = 0) => {
    const cols = [];
    [...text.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')].forEach((ch) => {
      const g = GLYPHS[ch];
      if (!g) return;
      if (cols.length) cols.push([]);
      if (ch === ' ') cols.gap = cols.length;
      g.forEach((c) => cols.push(c));
      if (ch === ' ') { for (let i = 0; i < extra; i++) cols.push([]); cols.gapEnd = cols.length; }
    });
    return cols;
  };

  class Sign {
    /**
     * @param {HTMLElement} host  élément qui contient l'enseigne
     * @param {object} opt        line : texte sur une ligne (large) ; stacked : texte sur plusieurs lignes (étroit) ;
     *                            ratio : hauteur des lettres, en largeurs de colonne ;
     *                            spill : petit canvas où se dépose la lueur renvoyée sur la façade
     */
    constructor(host, opt) {
      this.host = host;
      this.opt = { seg: 6, segNarrow: 4, ratio: 14, ratioNarrow: 19, breakpoint: 720, ...opt };
      this.canvas = document.createElement('canvas');
      this.canvas.className = 'sign__led';
      this.glow = document.createElement('canvas');
      this.glow.className = 'sign__glow';
      host.append(this.glow, this.canvas);
      this.g = this.canvas.getContext('2d');
      this.gg = this.glow.getContext('2d');
      this.base = 0;           // 0 = repos (blanc), 1 = niveaux en couleur
      this.pointer = null;     // position du pointeur sur l'enseigne
      this.text = null;        // texte provisoire (projet en solo)
      this.seen = true;        // hors de l'écran, l'enseigne ne se dessine plus
      this.resize();
      new ResizeObserver(() => this.resize()).observe(host);
      new IntersectionObserver(([e]) => { this.seen = e.isIntersecting; if (this.seen) this.draw(); }).observe(host);
    }

    show(text) {               // affiche un autre texte, ou revient au nom si null
      if (text === this.text) return;
      this.text = text;
      this.build();
      this.draw();
    }

    resize() {
      const w = this.host.clientWidth;
      if (!w || (w === this.w && Math.min(2, devicePixelRatio || 1) === this.dpr)) return;
      this.w = w;
      this.dpr = Math.min(2, devicePixelRatio || 1);
      this.build();
      this.draw();
    }

    build() {
      const { w, dpr, opt } = this;
      const narrow = w < opt.breakpoint, W = Math.round(w * dpr);
      // La grille est toujours calée sur le nom, pour que les lettres gardent la même taille d'un texte à l'autre.
      const base = (narrow ? opt.stacked : [opt.line]).map((t) => columnsOf(t));
      const grid = Math.max(...base.map((l) => l.length));
      let rows = base;
      if (this.text) {
        const words = this.text.split(' '), cols = columnsOf(this.text);
        // sur petit écran, un nom en deux mots passe sur deux lignes
        rows = narrow && cols.length > grid && words.length > 1 ? [columnsOf(words[0]), columnsOf(words.slice(1).join(' '))] : [cols];
        while (rows.length < base.length) rows.push([]);
      }
      const n = Math.max(grid, ...rows.map((l) => l.length));
      const pitch = Math.max(3, Math.floor(W / n));
      const bar = Math.max(2, Math.round(pitch * 0.76));
      if (!this.text && !narrow) rows = [columnsOf(opt.line, Math.floor((W - n * pitch) / pitch))];
      const segPitch = Math.round((narrow ? opt.segNarrow : opt.seg) * dpr);
      const seg = Math.max(1, Math.round(segPitch * 0.68));
      const gridPitch = Math.max(3, Math.floor(W / grid));
      const count = Math.round((gridPitch * (narrow ? opt.ratioNarrow : opt.ratio)) / segPitch);   // hauteur de lettre
      const lineGap = narrow ? segPitch * 4 : 0;
      const lineH = count * segPitch;
      const H = rows.length * lineH + (rows.length - 1) * lineGap;
      // abscisse de chaque colonne : les quelques pixels de reste se perdent dans l'espace entre les mots
      const cells = Math.floor((W + pitch - bar) / pitch);
      const [first] = rows, slack = !this.text && !narrow && first.gap ? W + pitch - bar - first.length * pitch : 0;
      this.X = Array.from({ length: Math.max(cells, first.length) }, (_, c) => c * pitch + (slack ? Math.round(slack * Math.min(1, Math.max(0, (c - first.gap) / (first.gapEnd - first.gap)))) : 0));
      Object.assign(this, { rows, n, pitch, bar, segPitch, seg, count, lineH, lineGap });
      this.canvas.width = W; this.canvas.height = H;
      this.canvas.style.height = H / dpr + 'px';
      this.total = rows.reduce((s, r) => s + r.length, 0) || 1;
      if (!this.level || this.level.length !== this.total) {
        this.level = new Float32Array(this.total);
        this.peak = new Float32Array(this.total);
        this.hold = new Float32Array(this.total);
        this.mix = new Float32Array(this.total).fill(this.base);
        this.bell = new Float32Array(this.total);
      }
      this.prerender(W, H);
    }

    // Trois calques peints une fois pour toutes : éteint, blanc, couleur. L'animation ne fait que les découper.
    prerender(W, H) {
      const make = (paint) => {
        const c = document.createElement('canvas');
        c.width = W; c.height = H;
        paint(c.getContext('2d'));
        return c;
      };
      const eachCell = (cb) => this.rows.forEach((row, r) => {
        const y0 = r * (this.lineH + this.lineGap);
        for (let c = 0; c < this.X.length; c++) {
          const spans = row[c] || [];
          for (let s = 0; s < this.count; s++) {
            const y = (s + 0.5) / this.count;
            const on = spans.some(([a, b]) => y >= a && y <= b);
            cb(this.X[c], y0 + s * this.segPitch, on, y);
          }
        }
      });
      const ramp = (g, y0) => {
        const grad = g.createLinearGradient(0, y0 + this.lineH, 0, y0);
        VU_STOPS.forEach(([p, c]) => grad.addColorStop(p, c));
        return grad;
      };
      this.off = make((g) => eachCell((x, y, on) => {
        g.fillStyle = on ? '#42474d' : '#0d0e10';
        g.fillRect(x, y, this.bar, this.seg);
      }));
      this.white = make((g) => { g.fillStyle = '#f4f6f4'; eachCell((x, y, on) => on && g.fillRect(x, y, this.bar, this.seg)); });
      this.color = make((g) => this.rows.forEach((row, r) => {
        g.fillStyle = ramp(g, r * (this.lineH + this.lineGap));
        row.forEach((spans, c) => {
          for (let s = 0; s < this.count; s++) {
            const y = (s + 0.5) / this.count;
            if (spans.some(([a, b]) => y >= a && y <= b)) g.fillRect(this.X[c], r * (this.lineH + this.lineGap) + s * this.segPitch, this.bar, this.seg);
          }
        });
      }));
      // la même rampe sur toute la grille, très sombre : le spectre se devine entre les lettres
      this.ghost = make((g) => this.rows.forEach((row, r) => {
        const y0 = r * (this.lineH + this.lineGap);
        g.fillStyle = ramp(g, y0);
        g.globalAlpha = 0.13;
        this.X.forEach((x) => { for (let s = 0; s < this.count; s++) g.fillRect(x, y0 + s * this.segPitch, this.bar, this.seg); });
      }));
      // halo : une version minuscule, étirée et floutée en CSS
      this.glow.width = Math.max(8, Math.round(W / this.pitch));
      this.glow.height = Math.max(8, Math.round(H / this.segPitch));
    }

    setMix(v) { this.base = v; }

    recolor() { this.prerender(this.canvas.width, this.canvas.height); this.draw(); }

    // Pointeur sur l'enseigne : les colonnes voisines montent à sa hauteur, en cloche, comme une bande d'égaliseur.
    point(x, y) { this.pointer = x === null ? null : { x: x * this.dpr, y: y * this.dpr }; }

    // levels : tableau 0..1 (une valeur par colonne) ; dt en secondes. Renvoie true tant que quelque chose bouge.
    update(levels, dt) {
      const { pointer: p, pitch, lineH, lineGap, base } = this;
      let moving = false, i = 0;
      this.rows.forEach((row, r) => {
        const y0 = r * (lineH + lineGap), near = p && p.y >= y0 - lineGap / 2 && p.y < y0 + lineH + lineGap / 2;
        row.forEach((_, c) => {
          let want = 0;
          if (near) {
            const d = (this.X[c] - p.x) / pitch + 0.5;
            want = Math.exp(-(d * d) / 34);
          }
          this.bell[i] += (want - this.bell[i]) * Math.min(1, dt * (want > this.bell[i] ? 18 : 7));
          if (this.bell[i] < 0.004) this.bell[i] = 0;
          const b = this.bell[i];
          this.height = near ? Math.min(1, Math.max(0.08, 1 - (p.y - y0) / lineH)) : this.height || 0.7;
          let v = levels ? levels[i] || 0 : 0;
          if (b) v = Math.max(v, b * this.height);
          this.mix[i] = Math.max(base, Math.min(1, b * 3));
          if (b) moving = true;
          this.level[i] = v > this.level[i] ? this.level[i] + (v - this.level[i]) * Math.min(1, dt * 40) : Math.max(v, this.level[i] - dt * 1.35);
          if (v >= this.peak[i]) { this.peak[i] = v; this.hold[i] = 0.55; }
          else if ((this.hold[i] -= dt) < 0) this.peak[i] = Math.max(this.level[i], this.peak[i] - dt * 0.7);
          i++;
        });
      });
      if (this.seen) this.draw();
      return moving;
    }

    draw() {
      const { g, canvas, bar, segPitch, seg, lineH, lineGap, count } = this;
      const playing = this.mix.every((m) => m >= 1);       // plus une seule lettre blanche : on saute ce calque
      g.clearRect(0, 0, canvas.width, canvas.height);
      g.drawImage(this.off, 0, 0);
      if (!playing) g.drawImage(this.white, 0, 0);
      let i = 0;
      this.rows.forEach((row, r) => {
        const y0 = r * (lineH + lineGap);
        row.forEach((spans, c) => {
          const mix = this.mix[i];
          if (mix > 0) {
            const x = this.X[c], lit = Math.round(this.level[i] * count);
            g.globalAlpha = mix;
            if (!playing) g.drawImage(this.off, x, y0, bar, lineH, x, y0, bar, lineH);
            if (lit > 0) {
              const y = y0 + (count - lit) * segPitch, h = lit * segPitch;
              g.drawImage(this.ghost, x, y, bar, h, x, y, bar, h);
              if (spans.length) g.drawImage(this.color, x, y, bar, h, x, y, bar, h);
            }
            const p = Math.round(this.peak[i] * count);
            if (p > 0) {
              const cy = (count - p + 0.5) / count;
              g.fillStyle = spans.some(([a, b]) => cy >= a && cy <= b) ? '#fff' : 'rgba(255,255,255,.22)';
              g.fillRect(x, y0 + (count - p) * segPitch, bar, seg);
            }
          }
          i++;
        });
      });
      g.globalAlpha = 1;
      this.gg.clearRect(0, 0, this.glow.width, this.glow.height);
      this.gg.drawImage(canvas, 0, 0, this.glow.width, this.glow.height);
      this.paintSpill();
    }

    // La lumière de l'enseigne retombe sur la façade : une bande de quelques pixels, étirée et floutée par le navigateur.
    paintSpill() {
      const { spill } = this.opt;
      if (!spill) return;
      const s = spill.getContext('2d'), w = spill.width, row = this.rows[0].length;
      if (this.lowHex !== VU_STOPS[1][1]) {
        this.lowHex = VU_STOPS[1][1];
        this.low = [1, 3, 5].map((k) => parseInt(this.lowHex.slice(k, k + 2), 16));
      }
      s.clearRect(0, 0, w, 1);
      const YELLOW = [250, 205, 90], RED = [255, 110, 90];
      const blend = (from, to, t) => from.map((c, i) => c + (to[i] - c) * Math.min(1, Math.max(0, t)));
      for (let k = 0; k < w; k++) {
        const at = Math.floor(((k + 0.5) / w) * row);
        let v = 0, m = 0, count = 0;                       // moyenne des colonnes voisines, pour une lueur sans rayures
        for (let i = Math.max(0, at - 8); i <= Math.min(row - 1, at + 8); i++) { v += this.level[i]; m += this.mix[i]; count++; }
        v /= count; m /= count;
        const lit = blend(blend(this.low, YELLOW, (v - 0.55) / 0.35), RED, (v - 0.85) / 0.15);
        const [r, g, b] = blend([235, 240, 245], lit, m);
        s.fillStyle = `rgb(${Math.round(r)} ${Math.round(g)} ${Math.round(b)} / ${(0.55 + (v * 1.3 - 0.55) * m).toFixed(3)})`;
        s.fillRect(k, 0, 1, 1);
      }
    }
  }

  // Le même lettrage, en SVG, pour le logo de la barre du haut.
  Sign.svg = (text, { pitch = 4, bar = 3, height = 30 } = {}) => {
    const cols = columnsOf(text);
    const rects = cols.flatMap((spans, c) => spans.map(([a, b]) => `<rect x="${c * pitch}" y="${(a * height).toFixed(1)}" width="${bar}" height="${((b - a) * height).toFixed(1)}"/>`));
    return `<svg viewBox="0 0 ${cols.length * pitch - (pitch - bar)} ${height}" fill="currentColor" aria-hidden="true">${rects.join('')}</svg>`;
  };

  window.Sign = Sign;
  window.Sign.columnsOf = columnsOf;
  window.VU_STOPS = VU_STOPS;
})();
