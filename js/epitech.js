// L'établi : my_hunter et setting_up, avec les mêmes règles que les programmes en C. Puis la matrice des compétences.
(() => {
  const $ = (s) => document.querySelector(s);
  const { el, clamp } = window.Desk;
  const btn = (cls, text, onClick) => { const b = el('button', cls, text); b.type = 'button'; if (onClick) b.addEventListener('click', onClick); return b; };

  /* ==================== my_hunter ==================== */
  (() => {
    const WIDTH = 800, HEIGHT = 600, PLANE_SIZE = 110, SPEED = 4 * 60;   // 4 px par image à 60 images par seconde
    const box = $('#hunter');
    const canvas = el('canvas', 'hunter__view');
    canvas.width = WIDTH; canvas.height = HEIGHT;
    canvas.tabIndex = 0;
    canvas.setAttribute('role', 'application');
    canvas.setAttribute('aria-label', 'my_hunter. Clique sur l’avion pour l’abattre. Au clavier : flèches pour viser, Espace pour tirer.');
    const g = canvas.getContext('2d');
    const start = btn('play hunter__start', 'Jouer', () => run(true));
    box.append(canvas, start);

    const load = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = src; });
    let sky, plane, running = false, x = 300, y = 170, frame = 0, clock = 0, score = 0, aim = null, shots = [], keys = {};
    const respawn = () => { x = -PLANE_SIZE; y = Math.floor(Math.random() * (HEIGHT - PLANE_SIZE)); };

    function draw() {
      if (!sky || !plane) return;
      g.drawImage(sky, 0, 0);
      g.drawImage(plane, frame * PLANE_SIZE, 0, PLANE_SIZE, PLANE_SIZE, x, y, PLANE_SIZE, PLANE_SIZE);
      g.fillStyle = '#fff';
      g.font = '700 30px B612, sans-serif';
      g.fillText('Score: ' + String(score % 10000).padStart(4, '0'), 6, 32);
      g.lineWidth = 3;
      shots.forEach((s) => {
        g.strokeStyle = s.hit ? `rgb(250 204 21 / ${s.life})` : `rgb(255 255 255 / ${s.life})`;
        g.beginPath(); g.arc(s.x, s.y, (1 - s.life) * (s.hit ? 70 : 26) + 4, 0, 7); g.stroke();
      });
      if (aim) {
        g.strokeStyle = '#fff'; g.lineWidth = 2;
        g.beginPath(); g.arc(aim.x, aim.y, 16, 0, 7); g.moveTo(aim.x - 24, aim.y); g.lineTo(aim.x + 24, aim.y); g.moveTo(aim.x, aim.y - 24); g.lineTo(aim.x, aim.y + 24); g.stroke();
      }
    }
    function shoot(px, py) {
      const hit = px >= x && px <= x + PLANE_SIZE && py >= y && py <= y + PLANE_SIZE;
      shots.push({ x: px, y: py, life: 1, hit });
      if (hit) { score++; respawn(); }
      Player.laser(hit);
    }
    const job = (dt) => {
      if (!running) return false;
      x += SPEED * dt;
      if (x > WIDTH) respawn();
      if ((clock += dt) > 0.1) { frame = (frame + 1) % 3; clock = 0; }
      if (aim) {
        const v = 420 * dt;
        aim.x = clamp(aim.x + ((keys.ArrowRight || 0) - (keys.ArrowLeft || 0)) * v, 0, WIDTH);
        aim.y = clamp(aim.y + ((keys.ArrowDown || 0) - (keys.ArrowUp || 0)) * v, 0, HEIGHT);
      }
      shots = shots.filter((s) => (s.life -= dt * 4) > 0);
      draw();
      return true;
    };
    function run(on) {
      if (on === running) return;
      running = on;
      start.hidden = on;
      box.classList.toggle('is-on', on);
      if (on) { canvas.focus({ preventScroll: true }); Ticker.add(job); } else { start.textContent = 'Reprendre'; Ticker.remove(job); draw(); }
    }
    canvas.addEventListener('pointerdown', (e) => {
      if (!running) return;
      e.preventDefault();
      canvas.focus({ preventScroll: true });
      aim = null;
      const r = canvas.getBoundingClientRect();
      shoot(((e.clientX - r.left) / r.width) * WIDTH, ((e.clientY - r.top) / r.height) * HEIGHT);
    });
    canvas.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { run(false); start.focus(); return; }
      if (!running) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); run(true); } return; }
      if (e.key.startsWith('Arrow')) { e.preventDefault(); keys[e.key] = 1; if (!aim) aim = { x: WIDTH / 2, y: HEIGHT / 2 }; }
      if (e.key === ' ' && !e.repeat) { e.preventDefault(); if (!aim) aim = { x: WIDTH / 2, y: HEIGHT / 2 }; shoot(aim.x, aim.y); }
    });
    canvas.addEventListener('keyup', (e) => { keys[e.key] = 0; });
    canvas.addEventListener('blur', () => { keys = {}; });

    // Les images ne se chargent qu'à l'approche ; hors de l'écran, la partie se met en pause.
    let asked = false;
    new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !asked) {
        asked = true;
        Promise.all([load('assets/hunter/background.webp'), load('assets/hunter/plane.webp'), document.fonts.load('700 30px B612')]).then(([a, b]) => { sky = a; plane = b; draw(); });
      }
      if (!entry.isIntersecting) run(false);
    }, { rootMargin: '300px 0px' }).observe(box);
  })();

  /* ==================== setting_up : le plus grand carré ==================== */
  (() => {
    const box = $('#square'), rule = $('#square-rule');
    const narrow = matchMedia('(max-width: 720px)').matches;
    const COLS = narrow ? 9 : 14, ROWS = 9;
    let map = [], numbers = [], best = 0, focus = 0;
    const cells = [];
    const grid = el('div', 'square');
    grid.setAttribute('role', 'grid');
    grid.setAttribute('aria-label', 'Carte de setting_up. Entrée ou Espace pose ou retire un obstacle, les flèches déplacent.');
    grid.style.setProperty('--cols', COLS);
    for (let r = 0; r < ROWS; r++) {
      const row = el('div', 'square__row');
      row.setAttribute('role', 'row');
      for (let c = 0; c < COLS; c++) {
        const b = btn('square__cell', '');
        b.setAttribute('role', 'gridcell');
        b.tabIndex = -1;
        b.dataset.i = cells.length;
        cells.push(b);
        row.append(b);
      }
      grid.append(row);
    }
    cells[0].tabIndex = 0;
    box.append(grid);

    const at = (r, c) => (r < 0 || c < 0 ? 0 : numbers[r * COLS + c]);
    // Le même parcours que solve_map() dans solve.c
    function solve() {
      best = 0;
      map.forEach((obstacle, i) => {
        const r = Math.floor(i / COLS), c = i % COLS;
        numbers[i] = obstacle ? 0 : Math.min(at(r, c - 1), at(r - 1, c), at(r - 1, c - 1)) + 1;
        if (numbers[i] > numbers[best]) best = i;
      });
      const size = numbers[best], br = Math.floor(best / COLS), bc = best % COLS;
      cells.forEach((b, i) => {
        const r = Math.floor(i / COLS), c = i % COLS, inside = size > 0 && r <= br && r > br - size && c <= bc && c > bc - size;
        b.className = 'square__cell' + (map[i] ? ' is-wall' : inside ? ' is-best' : '') + (i === best && size ? ' is-corner' : '');
        b.textContent = map[i] ? '' : numbers[i];
        b.setAttribute('aria-label', `Ligne ${r + 1}, colonne ${c + 1} : ${map[i] ? 'obstacle' : numbers[i]}${inside ? ', dans le carré' : ''}`);
      });
      say();
    }
    const say = () => { rule.textContent = `Plus grand carré : ${numbers[best]} × ${numbers[best]}. Pose ou retire un obstacle pour le changer.`; };
    const explain = (i) => {
      cells.forEach((b) => b.classList.remove('is-near'));
      if (i === null || map[i]) { say(); return; }
      const r = Math.floor(i / COLS), c = i % COLS;
      [[r, c - 1], [r - 1, c], [r - 1, c - 1]].forEach(([a, b]) => { if (a >= 0 && b >= 0) cells[a * COLS + b].classList.add('is-near'); });
      rule.textContent = `min(${at(r, c - 1)}, ${at(r - 1, c)}, ${at(r - 1, c - 1)}) + 1 = ${numbers[i]}`;
    };
    const shuffle = () => { do { map = Array.from({ length: COLS * ROWS }, () => Math.random() < 0.15); solve(); } while (numbers[best] < 4 || numbers[best] > 5); };
    const flip = (i) => { map[i] = !map[i]; solve(); explain(i); };
    const cellOf = (e) => { const b = e.target.closest('.square__cell'); return b ? +b.dataset.i : null; };
    grid.addEventListener('click', (e) => { const i = cellOf(e); if (i !== null) { move(i, false); flip(i); } });
    grid.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') explain(cellOf(e)); });
    grid.addEventListener('pointerleave', () => explain(null));
    function move(i, take = true) { cells[focus].tabIndex = -1; focus = i; cells[i].tabIndex = 0; if (take) { cells[i].focus(); explain(i); } }
    grid.addEventListener('keydown', (e) => {
      const r = Math.floor(focus / COLS), c = focus % COLS;
      const to = { ArrowUp: [r - 1, c], ArrowDown: [r + 1, c], ArrowLeft: [r, c - 1], ArrowRight: [r, c + 1], Home: [r, 0], End: [r, COLS - 1] }[e.key];
      if (!to) return;
      e.preventDefault();
      move(clamp(to[0], 0, ROWS - 1) * COLS + clamp(to[1], 0, COLS - 1));
    });
    $('#square-new').addEventListener('click', shuffle);
    shuffle();
  })();

  /* ==================== La matrice à fiches ==================== */
  (() => {
    const cap = (id) => window.CONFIG.tracks.find((t) => t.id === id).cap;
    const COLS = [
      ['REKA', cap('drums')], ['Taskbar', cap('bass')], ['Shade', cap('chords')], ['VM BG', cap('bed')],
      ['Rekabot', cap('voice')], ['reka.help', '#5cc8c2'], ['Epitech', cap('chip')], ['Ce site', '#f4f6f4'],
    ];
    // technologie, projets où elle est dans le code, ce que j'en fais
    const ROWS = [
      ['Python', 'REKA, Taskbar', 'Le cœur de REKA et de REKA Taskbar.'],
      ['Qt', 'REKA, Taskbar', 'Toute l’interface, faders et VU-mètres dessinés à la main compris.'],
      ['C', 'Epitech', 'my_hunter, my_sudo, setting_up et organized.'],
      ['C++', 'REKA', 'L’hôte qui charge les plugins VST dans un programme à part.'],
      ['C#', 'VM BG', 'Un seul fichier, compilé par Windows sans rien installer.'],
      ['Go', 'Shade', 'Les écrans, la carte graphique et les raccourcis de Reka Shade.'],
      ['TypeScript et Vue', 'Shade', 'L’interface de Reka Shade.'],
      ['JavaScript', 'Rekabot, reka.help, Ce site', 'Un bot, un site d’aide et la console que tu viens d’essayer.'],
      ['Node.js', 'Rekabot', 'Avec discord.js, et l’API de Stripe pour les paiements.'],
      ['HTML et CSS', 'Shade, reka.help, Ce site', 'Sans framework pour reka.help et pour ce site.'],
      ['WebGL', 'reka.help', 'L’anneau de captures en 3D, écrit sans bibliothèque.'],
      ['Lua', 'REKA', 'Le pont entre REKA et REAPER.'],
      ['API Windows', 'REKA, Taskbar, Shade, VM BG', 'Fenêtres, sons, écrans et raccourcis, appelés directement.'],
      ['Audio', 'REKA, Ce site', 'Un hôte VST, un analyseur de spectre et, ici, un synthétiseur.'],
      ['Tests automatiques', 'REKA, Taskbar, Shade', 'Plus de 300 pour REKA, plus de 140 pour REKA Taskbar.'],
      ['GitHub Actions', 'REKA, Taskbar, Shade, VM BG', 'Chaque envoi de code construit le logiciel.'],
    ];
    const table = el('table', 'pins');
    const head = el('tr', '', el('td', 'pins__blank'), ...COLS.map(([name, color]) => { const th = el('th', 'pins__col', el('span', '', name)); th.scope = 'col'; th.style.setProperty('--pin', color); return th; }), Object.assign(el('td', 'pins__blank'), {}));
    const body = el('tbody', '');
    ROWS.forEach(([tech, where, text]) => {
      const used = where.split(', '), th = el('th', 'pins__row', tech);
      th.scope = 'row';
      const tr = el('tr', '', th);
      COLS.forEach(([name, color]) => {
        const on = used.includes(name), td = el('td', 'pins__hole', el('span', on ? 'pin' : 'hole'), on ? el('span', 'sr', 'oui') : '');
        if (on) td.style.setProperty('--pin', color);
        tr.append(td);
      });
      tr.append(el('td', 'pins__text', text));
      body.append(tr);
    });
    table.append(Object.assign(el('caption', 'sr'), { textContent: 'Technologies utilisées dans chaque projet' }), el('thead', '', head), body);
    // survoler une colonne l'éclaire, comme on suit une rangée du doigt
    table.addEventListener('pointerover', (e) => { const c = e.target.closest('td, th'); table.dataset.col = c ? c.cellIndex : ''; });
    table.addEventListener('pointerleave', () => { table.dataset.col = ''; });
    $('#matrix').append(table);
  })();
})();
