// Section REKA : le sélecteur de thèmes et le schéma, avec un hôte de plugins qu'on peut faire planter.
(() => {
  const $ = (s) => document.querySelector(s);
  const { el, nbsp, Meter, setAccent } = window.Desk;

  /* ---------- Thèmes : vraies captures, vraies couleurs de VU-mètre ---------- */
  const THEMES = [
    ['studio', 'Dark Studio Pro', '#3b82f6', '#3b82f6'],
    ['synthwave', 'Synthwave', '#b266ff', '#00e5ff'],
    ['cyberpunk', 'Cyberpunk', '#fcee0a', '#00f0ff'],
    ['matrix', 'Matrix', '#39ff14', '#39ff14'],
    ['arcade', 'Arcade', '#f59e0b', '#3b82f6'],
    ['braise', 'Braise', '#ff6a3d', '#ffb347'],
    ['glace', 'Glace', '#e9f7ff', '#7dd3fc'],
    ['sakura', 'Sakura', '#ff8fc7', '#ffb3d9'],
    ['dracula', 'Dracula', '#bd93f9', '#50fa7b'],
    ['neige', 'Neige', '#2563eb', '#16a34a'],
  ];
  const shot = $('#reka-shot'), box = $('#themes');
  const first = { src: shot.getAttribute('src'), srcset: shot.srcset, alt: shot.alt };
  let wanted = 'studio';
  THEMES.forEach(([id, name, accent, vu]) => {
    const input = Object.assign(document.createElement('input'), { type: 'radio', name: 'reka-theme', value: id, checked: id === 'studio' });
    const chip = el('span', 'themes__chip');
    chip.style.background = `linear-gradient(90deg, ${accent} 50%, ${vu} 50%)`;
    box.append(el('label', 'themes__item', input, chip, el('span', '', name)));
    input.addEventListener('change', async () => {
      wanted = id;
      setAccent(vu);
      if (id === 'studio') { shot.srcset = first.srcset; shot.src = first.src; shot.alt = first.alt; return; }
      const next = new Image();
      next.src = `assets/themes/${id}.webp`;
      try { await next.decode(); } catch (e) { return; }
      if (wanted !== id) return;                             // un autre thème a été choisi entre-temps
      shot.removeAttribute('srcset');
      shot.src = next.src;
      shot.alt = `La console REKA avec le thème ${name}.`;
    });
  });

  /* ---------- L'hôte de plugins : mêmes règles que dans core/reka_host.py ---------- */
  const RESTART = 1000, WINDOW = 60000, MAX = 3;             // relance après 1 s ; 3 plantages tolérés par minute
  const host = $('#host'), state = $('#host-state'), button = $('#crash'), log = $('#log');
  const meter = new Meter($('#flow-vu'), { channels: 2, horizontal: true, seg: 4, gap: 3 });
  let crashes = [], seq = 0, busy = false, gaveUp = false, showUntil = 0;

  const write = (from, text, cls = '') => {
    const time = new Date().toLocaleTimeString('fr-FR');
    log.append(el('li', cls, el('time', '', time), from ? el('b', '', from) : '', el('span', '', text)));
    while (log.children.length > 9) log.firstChild.remove();
  };
  const hello = () => {
    write('hôte', '{"type":"hello","version":"1.0.0","protocol":1}');
    write('REKA', `{"id":${++seq},"cmd":"load","chains":[6]}`);
    write('hôte', `{"type":"ack","id":${seq}}`);
  };
  const setHost = (cls, text, label, disabled) => {
    host.classList.remove('is-down', 'is-dead');
    if (cls) host.classList.add(cls);
    $('#host-lamp').classList.toggle('is-on', !cls);
    $('#host-wire').classList.toggle('is-cut', !!cls);
    state.textContent = nbsp(text);
    button.textContent = label;
    button.setAttribute('aria-disabled', disabled);
  };
  button.addEventListener('click', () => {
    if (busy) return;
    const now = Date.now();
    showUntil = now + 5000;
    Ticker.wake();
    if (gaveUp) {
      gaveUp = false; crashes = [];
      setHost('', 'En marche.', 'Faire planter un plugin', false);
      hello();
      return;
    }
    crashes = [...crashes.filter((t) => now - t < WINDOW), now];
    if (crashes.length > MAX) {
      gaveUp = true;
      write('', `Moteur REKA arrêté ${crashes.length} fois en 60 s : abandon.`, 'is-error');
      setHost('is-dead', 'Le moteur d’effets s’est arrêté plusieurs fois : un plugin plante peut-être. Retire-le puis relance REKA.', 'Retirer et relancer', false);
      return;
    }
    busy = true;
    write('', 'Moteur REKA arrêté : relance.', 'is-warn');
    setHost('is-down', 'Arrêté. Relance dans une seconde…', 'Faire planter un plugin', true);
    setTimeout(() => { busy = false; hello(); setHost('', 'En marche, même chaîne d’effets.', 'Faire planter un plugin', false); }, RESTART);
  });
  hello();

  // Le VU-mètre de REKA continue pendant le plantage : c'est tout l'intérêt.
  let t = 0;
  Ticker.add((dt) => {
    t += dt;
    const live = Player.running, fake = Date.now() < showUntil;
    const level = (k) => -17 + 6 * Math.sin(t * 7 + k) + 5 * Math.sin(t * 17.3 + 2 * k);
    const moving = meter.update(live ? Player.masterLevels() : fake ? [level(0), level(0.6)] : [-60, -60], dt);
    return live || fake || moving;
  });
})();
