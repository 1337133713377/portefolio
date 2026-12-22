// Le rectangle : un seul pour toute la page. Il va d'une scène à la suivante en changeant de forme, et son image
// passe par une mosaïque, comme l'avatar qui devient la photo. Tout dépend d'un nombre, `pos` :
// 0 = première scène, 1 = deuxième, 1,5 = à mi-chemin entre la deuxième et la troisième.
(() => {
  const root = document.documentElement;
  const story = document.querySelector('.story'), stage = story.querySelector('.stage');
  const canvas = stage.querySelector('.mosaic'), ctx = canvas.getContext('2d');
  const links = [...document.querySelectorAll('.menu a')];
  const roomy = matchMedia('(prefers-reduced-motion: no-preference) and (min-height: 36rem)');
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

  const later = window.requestIdleCallback || setTimeout;
  const picture = (src) => { const i = new Image(); i.onload = () => { wake(); later(() => reduced(i, 1)); }; i.src = src; return i; };
  const scenes = [...stage.querySelectorAll('.scene')].map((node) => {
    const face = node.querySelector('.face'), img = face.querySelector('img'), first = picture(img.src);
    return { node, id: node.id, face, img, others: (face.dataset.faces || '').split(' ').filter(Boolean), images: [first], shown: first, from: first, flip: 1, at: 0 };
  });
  const last = scenes.length - 1;
  root.style.setProperty('--last', last);

  let staged = false, current = null, pos = 0, speed = 0, at = 0, intro = 1, step = 1, stand = null, id = 0, then = 0;
  let idle = true, touching = false, low = false, timer = 0;

  /* ---------- Mosaïque ---------- */

  // Du plus fin au plus gros : nombre de carrés sur le côté d'une image carrée.
  const LEVELS = [128, 64, 32, 16, 8];
  // Versions de plus en plus petites d'une image, de moitié en moitié : chaque carré prend la vraie couleur moyenne.
  const small = new WeakMap();
  function reduced(img, cols) {
    if (!small.has(img)) {
      const list = [[img, img.naturalWidth, img.naturalHeight]];
      for (let [from, w, h] = list[0]; w > 16;) {
        const c = document.createElement('canvas');
        c.width = w = Math.ceil(w / 2); c.height = h = Math.ceil(h / 2);
        c.getContext('2d').drawImage(from, 0, 0, w, h);
        list.push([from = c, w, h]);
      }
      small.set(img, list);
    }
    return small.get(img).findLast(([, w]) => w >= cols) || small.get(img)[0];
  }
  // Même cadrage que `object-fit: cover` et `object-position` dans le CSS.
  function paint(img, [px, py], ratio, cols, rows, alpha) {
    if (!img.naturalWidth || !alpha) return;
    const own = img.naturalWidth / img.naturalHeight, w = Math.min(1, ratio / own), h = Math.min(1, own / ratio);
    const [src, sw, sh] = reduced(img, cols / w);
    ctx.globalAlpha = alpha;
    ctx.drawImage(src, (1 - w) * px * sw, (1 - h) * py * sh, w * sw, h * sh, 0, 0, cols, rows);
  }
  function mosaic(r, level, layers) {
    const ratio = r.w / r.h, side = Math.sqrt(ratio);
    canvas.width = Math.max(1, Math.round(level * side));
    canvas.height = Math.max(1, Math.round(level / side));
    layers.forEach(([scene, img, alpha]) => paint(img, scene.focus, ratio, canvas.width, canvas.height, alpha));
    canvas.style.cssText = `visibility:visible;width:${r.w}px;height:${r.h}px;transform:translate(${r.x}px,${r.y}px)`;
  }

  // La deuxième image d'une scène est prête avant le premier survol, les suivantes arrivent à la demande.
  function prime() {
    if (current?.others.length && document.readyState === 'complete') current.images[1] ||= picture(current.others[0]);
  }

  /* ---------- Une image de l'animation ---------- */

  const pick = (i) => (stand?.at === i ? stand.scene : scenes[Math.min(i, last)]);
  function render() {
    const a = Math.floor(pos), f = pos - a, A = pick(a), B = pick(a + 1), N = f < 0.5 ? A : B;
    // force de la mosaïque, de 0 (image nette) à 1 (gros carrés)
    let k = Math.min(f, 1 - f) / 0.3, rect, layers;
    if (k > 1 / 6) {
      const m = clamp((f - 0.05) / 0.9), t = m < 0.5 ? 4 * m ** 3 : 1 - (2 - 2 * m) ** 3 / 2;
      rect = Object.fromEntries(['x', 'y', 'w', 'h'].map((p) => [p, A.rect[p] + (B.rect[p] - A.rect[p]) * t]));
      layers = [[A, A.shown, 1], [B, B.shown, smooth(0.42, 0.58, f)]];
    } else {
      rect = N.rect;
      k = Math.max(Math.min(N.flip, 1 - N.flip) / 0.42, intro);
      layers = [[N, N.from, 1], [N, N.shown, smooth(0.42, 0.58, N.flip)]];
    }
    const level = Math.min(LEVELS.length, Math.floor(k * 6));
    if (level) mosaic(rect, LEVELS[level - 1], layers); else canvas.style.visibility = 'hidden';
    scenes.forEach((s) => {
      const away = s === A ? f : s === B ? 1 - f : 1;
      s.node.style.setProperty('--o', ((1 - smooth(0.05, 0.3, away)) * (1 - intro)).toFixed(3));
      s.node.classList.toggle('is-on', s === N);
      s.node.classList.toggle('is-sharp', s === N && !level);
    });
    if (current === N) return;
    current = N;
    prime();
    links.forEach((l) => { if (l.hash === '#' + N.id) l.setAttribute('aria-current', 'true'); else l.removeAttribute('aria-current'); });
  }

  /* ---------- Du défilement à `pos` ---------- */

  // Pendant le défilement, `pos` le suit. Dès qu'il s'arrête, `pos` rejoint une scène entière, `at`. Un geste suffit
  // pour changer de scène, même petit (NUDGE) : un cran de molette, une flèche du clavier, un glissement du doigt.
  const NUDGE = 36;
  const free = () => (scrollY - story.offsetTop) / step, raw = () => clamp(free(), 0, last), below = () => free() > last + 0.02;
  function go(i) {
    at = i;
    scrollTo({ top: story.offsetTop + i * step, behavior: i === last && below() ? 'smooth' : 'instant' });
    wake();
  }
  function target() {
    if (idle) return at;
    const r = raw(), i = Math.floor(r), f = r - i;
    return i + f + (smooth(0, 1, f) - f) * 0.5;
  }
  function settle() {
    if (touching) return;                                   // le doigt est encore posé
    idle = true;
    const r = raw(), way = Math.abs(r - at);
    const count = way * step < (low ? step / 2 : NUDGE) ? 0 : Math.max(1, Math.round(way));
    at += Math.sign(r - at) * count;
    // La scène est fixe : recaler le défilement ne se voit pas, et chaque scène demande ainsi le même geste.
    if (count && r < last) go(at);
    low = below();                                          // en remontant du pied de page, on s'arrête d'abord sur la dernière scène
    wake();
  }
  function frame(now) {
    const dt = Math.min(0.05, (now - then) / 1000), to = target();
    then = now;
    if (intro > 0.9) pos = to;                              // page ouverte en cours de route : pas de défilé
    if (Math.abs(to - pos) > 1.4) {
      // Grand saut (menu, touches Début et Fin, bouton Retour) : la scène du moment prend la place voisine de
      // l'arrivée, et son image devient directement la bonne, sans passer par les autres.
      const i = Math.round(to), near = Math.round(pos), side = Math.sign(pos - to);
      stand = { at: i + side, scene: pick(near) };
      pos = i + side * (1 - Math.abs(pos - near));
    }
    for (let n = 0; n < 4; n++) { speed += (120 * (to - pos) - 22 * speed) * dt / 4; pos = clamp(pos + speed * dt / 4, 0, last); }  // ressort sans rebond
    if (Math.abs(to - pos) < 0.0006 && Math.abs(speed) < 0.01) { pos = to; speed = 0; }
    let busy = pos !== to || speed !== 0;
    if (!busy) stand = null;
    if (intro && pick(Math.round(pos)).shown.complete) { intro = Math.max(0, intro - dt / 0.9); busy = true; }
    scenes.forEach((s) => {
      if (s.flip < 1) { s.flip = Math.min(1, s.flip + dt / 0.55); busy = true; }
      if (s.flip > 0.5 && s.img.src !== s.shown.src) s.img.src = s.shown.src;   // sous les gros carrés, l'échange ne se voit pas
    });
    render();
    id = busy ? requestAnimationFrame(frame) : 0;
  }
  function wake() { if (staged && !id) { then = performance.now(); id = requestAnimationFrame(frame); } }

  /* ---------- Mise en place ---------- */

  function measure() {
    if (!staged) return;
    const inside = !below();
    const o = stage.getBoundingClientRect();
    scenes.forEach((s) => {
      const r = s.face.getBoundingClientRect();
      s.rect = { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height };
      s.focus = getComputedStyle(s.img).objectPosition.split(' ').map((v) => parseFloat(v) / 100);
    });
    step = (story.offsetHeight - stage.offsetHeight) / last;
    if (inside && at) go(at);                               // fenêtre redimensionnée : on garde la même scène
    render();
    wake();
  }
  // En scène, les ancres (#reka…) sont gérées ici : les identifiants quittent les sections, toutes au même endroit.
  function setup() {
    staged = roomy.matches;
    root.classList.toggle('staged', staged);
    scenes.forEach((s) => { if (staged) s.node.removeAttribute('id'); else s.node.id = s.id; });
    measure();
  }
  const find = (hash) => scenes.findIndex((s) => '#' + s.id === hash);

  setup();
  roomy.addEventListener('change', () => { setup(); if (!staged) scenes[at].node.scrollIntoView({ behavior: 'instant' }); });
  new ResizeObserver(measure).observe(stage);
  document.fonts?.ready.then(measure);
  const moved = () => { idle = false; clearTimeout(timer); timer = setTimeout(settle, 130); wake(); };
  addEventListener('scroll', () => { if (staged) moved(); }, { passive: true });
  addEventListener('touchstart', () => { touching = true; }, { passive: true });
  ['touchend', 'touchcancel'].forEach((type) => addEventListener(type, (e) => { touching = e.touches.length > 0; if (staged) moved(); }, { passive: true }));
  if (staged && find(location.hash) > 0 && !scrollY) go(find(location.hash));

  document.addEventListener('click', (e) => {
    const link = e.target.closest?.('a[href^="#"]'), i = link && staged ? find(link.hash) : -1;
    if (i < 0) return;
    e.preventDefault();
    if (link.hash !== location.hash) history.pushState(null, '', i ? link.hash : location.pathname);
    go(i);
    const title = scenes[i].node.querySelector('.title');
    title.tabIndex = -1;
    title.focus({ preventScroll: true });
  });
  // Au clavier, la page suit l'élément sélectionné.
  stage.addEventListener('focusin', (e) => {
    const i = scenes.findIndex((s) => s.node.contains(e.target));
    if (staged && e.target.matches(':focus-visible') && i !== at) go(i);
  });

  /* ---------- L'autre face des images : au survol, au toucher ou avec Entrée ---------- */

  function flip(s, i) {
    s.at = i % (s.others.length + 1);
    s.images[s.at] ||= picture(s.others[s.at - 1]);
    const next = s.images[s.at];
    if (next === s.shown) return;
    next.decode().catch(() => {}).then(() => {
      if (s.images[s.at] !== next || !next.naturalWidth) return;
      s.from = s.shown; s.shown = next;
      if (staged) { s.flip = 0; wake(); } else s.img.src = next.src;
    });
  }
  scenes.filter((s) => s.others.length).forEach((s) => {
    let theme = 0;                                          // chaque passage montre l'image suivante
    s.face.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') flip(s, (theme = (theme % s.others.length) + 1)); });
    s.face.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') flip(s, 0); });
    s.face.addEventListener('click', () => { flip(s, s.at + 1); theme = s.at; });
  });
  addEventListener('load', prime);
})();
