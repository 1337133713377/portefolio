// Le câble du contact : il sort de la prise « Toi », sa fiche est scotchée à la façade.
// On la décolle, on la branche dans une prise : le lien s'ouvre. Les prises restent de simples liens.
(() => {
  const root = document.getElementById('patch'), canvas = document.getElementById('cable'), list = document.getElementById('jacks');
  if (!root || !canvas) return;
  const g = canvas.getContext('2d'), box = (x, y, bw, bh, r) => (g.roundRect ? g.roundRect(x, y, bw, bh, r) : g.rect(x, y, bw, bh)), tape = root.querySelector('.patch__tape'), you = root.querySelector('.patch__you .jack__hole');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const N = 34, GRAVITY = 2600, DAMP = 0.985, LOOPS = 22, STUCK = 4;      // STUCK : segments pris sous le ruban
  let w = 0, h = 0, dpr = 1, base = 0, rest = 0, out = { x: 0, y: 0 }, stuck = { x: 0, y: 0, a: 0 };
  let points = [], mode = 'taped', held = null, docked = null, still = 0, sockets = [], openedAt = 0;

  const center = (node, r) => { const o = node.getBoundingClientRect(); return { x: o.left - r.left + o.width / 2, y: o.top - r.top + o.height / 2, w: o.width }; };
  function layout() {
    const r = canvas.getBoundingClientRect();
    if (!r.width) return;
    const moved = Math.abs(r.width - w) > 1 || Math.abs(r.height - h) > 1;
    dpr = Math.min(3, devicePixelRatio || 1);
    w = r.width; h = r.height;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    sockets = [...list.querySelectorAll('.jack')].map((a) => ({ a, ...center(a.querySelector('.jack__hole'), r) }));
    out = center(you, r);
    const t = center(tape, r);
    stuck = { x: t.x + t.w / 2 - 4, y: t.y + 2, a: -0.05 };
    base = Math.hypot(stuck.x - out.x, stuck.y - out.y) * 1.32;
    if (docked) docked = sockets.find((s) => s.a === docked.a) || null;
    if (mode === 'docked' && !docked) mode = 'free';
    if (moved || !points.length) {
      rest = base / (N - 1);
      points = Array.from({ length: N }, (_, i) => { const k = i / (N - 1), x = out.x + (stuck.x - out.x) * k, y = out.y + (stuck.y - out.y) * k + Math.sin(k * Math.PI) * base * 0.25; return { x, y, px: x, py: y }; });
      if (mode === 'free') mode = 'taped';
    }
    root.classList.add('has-cable');
    kick();
  }
  const kick = () => { still = 0; Ticker.add(job); };

  // Les points tenus : la prise « Toi », puis la fiche (scotchée, tenue ou branchée).
  function pin() {
    points[0].x = out.x; points[0].y = out.y;
    points[1].x = out.x; points[1].y = out.y + rest;         // le câble sort droit de la prise
    const end = points[N - 1];
    if (mode === 'held') { end.x = held.x; end.y = held.y; }
    else if (mode === 'docked') { end.x = docked.x; end.y = docked.y; points[N - 2].x = docked.x; points[N - 2].y = docked.y + rest; }
    else if (mode === 'taped') for (let k = 0; k <= STUCK; k++) { const p = points[N - 1 - k]; p.x = stuck.x - Math.cos(stuck.a) * rest * k; p.y = stuck.y - Math.sin(stuck.a) * rest * k; }
  }
  const fixed = (i) => i < 2 || (mode === 'held' && i === N - 1) || (mode === 'docked' && i > N - 3) || (mode === 'taped' && i >= N - 1 - STUCK);
  function step(dt) {
    // Le câble se déroule derrière la façade quand on tire, et se range quand on lâche.
    const end = points[N - 1], far = Math.hypot(end.x - out.x, end.y - out.y);
    const want = mode === 'free' ? Math.min(base, h - out.y - 96) : Math.max(base, far * 1.12);
    rest += (want / (N - 1) - rest) * Math.min(1, dt * 14);
    for (let i = 0; i < N; i++) {
      const p = points[i];
      if (fixed(i)) { p.px = p.x; p.py = p.y; continue; }
      const vx = (p.x - p.px) * DAMP, vy = (p.y - p.py) * DAMP;
      p.px = p.x; p.py = p.y;
      p.x += vx; p.y += vy + GRAVITY * dt * dt;
    }
    for (let k = 0; k < LOOPS; k++) {
      pin();
      for (let i = 0; i < N - 1; i++) {
        const a = points[i], b = points[i + 1], fa = fixed(i), fb = fixed(i + 1);
        if (fa && fb) continue;
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, f = (d - rest) / d;
        const wa = fa ? 0 : fb ? 1 : 0.5, wb = 1 - wa;
        a.x += dx * f * wa; a.y += dy * f * wa;
        b.x -= dx * f * wb; b.y -= dy * f * wb;
      }
    }
    points.forEach((p) => { if (p.y > h - 8) { p.y = h - 8; p.px += (p.x - p.px) * 0.3; } });
  }
  const job = (dt) => {
    if (reduced) { for (let i = 0; i < 420; i++) step(1 / 120); draw(); Ticker.remove(job); return false; }
    const before = points.map((p) => [p.x, p.y]);
    for (let i = Math.max(1, Math.round(dt * 120)); i > 0; i--) step(1 / 120);
    draw();
    const moved = points.reduce((m, p, i) => Math.max(m, Math.abs(p.x - before[i][0]) + Math.abs(p.y - before[i][1])), 0);
    still = moved < 0.1 && mode !== 'held' ? still + dt : 0;
    if (still > 0.3) { Ticker.remove(job); return false; }
    return true;
  };

  function draw() {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const path = (dx, dy) => {
      g.beginPath(); g.moveTo(points[0].x + dx, points[0].y + dy);
      for (let i = 1; i < N - 1; i++) { const a = points[i], b = points[i + 1]; g.quadraticCurveTo(a.x + dx, a.y + dy, (a.x + b.x) / 2 + dx, (a.y + b.y) / 2 + dy); }
      g.lineTo(points[N - 1].x + dx, points[N - 1].y + dy);
    };
    // vue de face d'une fiche branchée : un capuchon rond
    const cap = (p) => {
      g.fillStyle = 'rgb(0 0 0 / .35)'; g.beginPath(); g.arc(p.x + 3, p.y + 9, 24, 0, 7); g.fill();
      g.fillStyle = '#1c2023'; g.beginPath(); g.arc(p.x, p.y, 23, 0, 7); g.fill();
      g.strokeStyle = 'rgb(255 255 255 / .22)'; g.lineWidth = 1.5; g.beginPath(); g.arc(p.x, p.y, 21.5, 3.6, 5.9); g.stroke();
      g.fillStyle = '#2c3236'; g.beginPath(); g.arc(p.x, p.y, 14, 0, 7); g.fill();
    };
    cap(points[0]);
    if (mode === 'docked') cap(points[N - 1]);
    g.lineCap = g.lineJoin = 'round';
    path(4, 13); g.strokeStyle = 'rgb(0 0 0 / .22)'; g.lineWidth = 12; g.stroke();
    path(0, 0); g.strokeStyle = '#7a1d17'; g.lineWidth = 12; g.stroke();
    path(0, -0.5); g.strokeStyle = '#d9372c'; g.lineWidth = 9; g.stroke();
    path(-1, -2.5); g.strokeStyle = 'rgb(255 255 255 / .3)'; g.lineWidth = 1.6; g.stroke();
    if (mode === 'docked') return;
    // la fiche jack, dans l'axe du câble
    const e = points[N - 1], b = points[N - 3];
    g.save(); g.translate(e.x, e.y); g.rotate(Math.atan2(e.y - b.y, e.x - b.x));
    g.fillStyle = 'rgb(0 0 0 / .28)'; g.fillRect(2, 6, 96, 16);
    g.fillStyle = '#1c2023'; g.beginPath(); box(-6, -13, 58, 26, 4); g.fill();
    g.fillStyle = 'rgb(255 255 255 / .16)'; g.fillRect(-3, -10, 52, 4);
    g.fillStyle = '#b9bfc2'; g.beginPath(); box(52, -8, 46, 16, [0, 7, 7, 0]); g.fill();
    g.fillStyle = 'rgb(255 255 255 / .75)'; g.fillRect(53, -5.5, 40, 3);
    g.fillStyle = '#111416'; g.fillRect(70, -8, 3, 16); g.fillRect(82, -8, 3, 16);
    g.restore();
  }

  const local = (e) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const nearest = (p) => { const s = sockets.map((o) => ({ o, d: Math.hypot(o.x - p.x, o.y - p.y) })).sort((a, b) => a.d - b.d)[0]; return s && s.d < s.o.w / 2 + 14 ? s.o : null; };
  const onPlug = (p) => {
    if (!points.length) return false;
    const e = points[N - 1], b = points[N - 3], a = Math.atan2(e.y - b.y, e.x - b.x), reach = mode === 'docked' ? 0 : 46;
    return Math.hypot(e.x + Math.cos(a) * reach - p.x, e.y + Math.sin(a) * reach - p.y) < (mode === 'docked' ? 30 : 56);
  };
  const glow = (s) => sockets.forEach((o) => o.a.classList.toggle('is-near', o === s));

  // Le canvas laisse passer les clics (les prises sont dessous) : on attrape la fiche depuis la section.
  root.addEventListener('pointerdown', (e) => {
    const p = local(e);
    if (e.button || !onPlug(p)) return;
    e.preventDefault();
    held = p; docked = null; mode = 'held';
    root.setPointerCapture(e.pointerId);
    root.classList.add('is-holding');
    kick();
  });
  root.addEventListener('touchstart', (e) => { if (onPlug(local(e.touches[0]))) e.preventDefault(); }, { passive: false });
  root.addEventListener('pointermove', (e) => {
    const p = local(e);
    if (mode !== 'held') { root.classList.toggle('can-hold', onPlug(p)); return; }
    const near = nearest(p);
    held = near ? { x: near.x, y: near.y } : p;              // aimanté par la prise la plus proche
    glow(near);
    kick();
  });
  const drop = (e) => {
    if (mode !== 'held') return;
    const near = e.type === 'pointerup' && nearest(local(e));
    held = null; mode = 'free';
    root.classList.remove('is-holding');
    glow(null);
    if (near) {
      docked = near; mode = 'docked'; openedAt = performance.now();
      Player.clunk();
      setTimeout(() => { if (docked === near) near.a.click(); }, 350);
    }
    kick();
  };
  root.addEventListener('pointerup', drop);
  root.addEventListener('pointercancel', drop);
  // Le vrai clic qui suit la dépose ne doit pas ouvrir le lien une deuxième fois.
  list.addEventListener('click', (e) => { if (e.isTrusted && performance.now() - openedAt < 300) e.preventDefault(); }, true);
  list.addEventListener('dragstart', (e) => e.preventDefault());

  document.addEventListener('jacks', () => requestAnimationFrame(layout));
  new ResizeObserver(layout).observe(root);
  document.fonts.ready.then(layout);
})();
