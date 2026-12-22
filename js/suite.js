// Les démos de la suite REKA : barre des tâches, couleurs de l'écran, fond de Voicemeeter, bot Discord.
(() => {
  const $ = (s) => document.querySelector(s);
  const { el, Meter, fmt, clamp } = window.Desk;
  const { tracks, githubUser } = window.CONFIG;
  const btn = (cls, text, onClick) => { const b = el('button', cls, text); b.type = 'button'; if (onClick) b.addEventListener('click', onClick); return b; };
  const svg = (paths, size = 18) => { const s = el('span', 'ico'); s.innerHTML = `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">${paths}</svg>`; return s; };

  // La molette ne règle un volume que si la page n'est pas déjà en train de défiler.
  let scrolledAt = 0;
  addEventListener('scroll', () => { scrolledAt = performance.now(); }, { passive: true });

  /* ==================== REKA Taskbar ==================== */
  (() => {
    const bar = el('div', 'bar');
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', 'REKA Taskbar, reliée à la console de cette page');

    // Démarrer : le sommaire de la page
    const start = btn('bar__btn bar__start', '', () => toggleMenu(menu.hidden));
    start.append(svg('<path d="M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3zM13 13h8v8h-8z"/>', 17));
    start.setAttribute('aria-label', 'Démarrer');
    start.setAttribute('aria-expanded', 'false');
    const menu = el('ul', 'bar__menu');
    menu.hidden = true;
    [['Accueil', '#top'], ...[...document.querySelectorAll('#menu a')].map((a) => [a.textContent, a.getAttribute('href')])].forEach(([text, href]) => {
      const a = el('a', '', text);
      a.href = href;
      a.addEventListener('click', () => toggleMenu(false));
      menu.append(el('li', '', a));
    });
    function toggleMenu(open) { menu.hidden = !open; start.setAttribute('aria-expanded', open); }
    document.addEventListener('click', (e) => { if (!menu.hidden && !bar.contains(e.target)) toggleMenu(false); });
    bar.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { toggleMenu(false); start.focus(); } });

    const reka = el('a', 'bar__btn bar__reka');
    reka.href = '#reka';
    const mark = Object.assign(new Image(), { src: 'assets/reka-mark.webp', alt: 'REKA', width: 44, height: 22 });
    reka.append(mark, el('i', 'bar__dot'));

    const play = btn('bar__play', '', () => Player.toggle());
    play.innerHTML = '<svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true"><path class="i-play" d="M3 1.5v13l11-6.5z"/><path class="i-pause" d="M3 2h4v12H3zM9 2h4v12H9z"/></svg>';
    play.setAttribute('aria-label', 'Lecture ou pause');
    play.setAttribute('aria-pressed', 'false');
    const media = el('div', 'bar__box bar__media', el('span', 'bar__cover', 'N'), el('span', 'bar__title', 'Néons de minuit'), play);

    const SHORT = { drums: 'BAT', bass: 'BAS', chords: 'ACC', bed: 'FON', voice: 'VOI', chip: '8BI' };
    const chans = tracks.map((t) => {
      const label = el('span', 'bar__name', SHORT[t.id]), vu = el('canvas');
      const b = btn('bar__ch', '', () => Player.setMute(t.id, !Player.state.mute[t.id]));
      b.append(label, vu);
      let back = 0;
      const nudge = (d) => {
        const next = clamp(Player.state.gain[t.id] + d, -60, 12);
        Player.setGain(t.id, next);
        label.textContent = fmt(next);
        clearTimeout(back);
        back = setTimeout(() => { label.textContent = SHORT[t.id]; }, 900);
      };
      b.addEventListener('wheel', (e) => {
        if (performance.now() - scrolledAt < 300) return;
        e.preventDefault();
        nudge(e.deltaY < 0 ? 1 : -1);
      }, { passive: false });
      b.addEventListener('keydown', (e) => {
        const d = { ArrowUp: 1, ArrowDown: -1 }[e.key];
        if (d) { e.preventDefault(); nudge(d); }
      });
      return { t, b, vu };
    });
    const phonesDb = el('span', 'bar__db'), phonesVu = el('canvas');
    const phones = el('div', 'bar__box bar__phones', svg('<path d="M4 15v-3a8 8 0 0 1 16 0v3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 14h4v7H5a2 2 0 0 1-2-2zM17 14h4v5a2 2 0 0 1-2 2h-2z"/>'), phonesDb, phonesVu);
    const day = el('span', 'bar__day'), hour = el('b', '');
    const clock = el('div', 'bar__box bar__clock', day, hour);
    const tell = () => {
      const d = new Date();
      day.textContent = d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
      hour.textContent = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    };
    tell(); setInterval(tell, 10000);

    bar.append(menu, start, reka, media, el('div', 'bar__box bar__chans', ...chans.map((c) => c.b)), phones, clock);
    const dock = $('#bar-dock');
    dock.append(bar);

    chans.forEach((c) => { c.meter = new Meter(c.vu, { channels: 2, horizontal: true, seg: 3, gap: 2 }); });
    const phonesMeter = new Meter(phonesVu, { channels: 2, seg: 3, gap: 2 });
    Ticker.add((dt) => {
      const on = Player.running;
      let moving = phonesMeter.update(on ? Player.masterLevels() : [-60, -60], dt);
      chans.forEach((c) => { const v = on ? Player.level(c.t.id) : -60; if (c.meter.update([v, v], dt)) moving = true; });
      return on || moving;
    });

    const sync = () => {
      const { state } = Player;
      play.setAttribute('aria-pressed', state.playing);
      phonesDb.textContent = fmt(state.master) + ' dB';
      chans.forEach(({ t, b }) => {
        const off = state.mute[t.id] || (state.solo && state.solo !== t.id);
        b.classList.toggle('is-off', !!off);
        b.setAttribute('aria-pressed', state.mute[t.id]);
        b.setAttribute('aria-label', `${SHORT[t.id]}, ${t.name}, ${fmt(state.gain[t.id])} décibels. Un clic coupe, les flèches haut et bas règlent le volume.`);
      });
    };
    Player.on(sync); sync();

    // Garder la barre en bas de l'écran : la démo devient la vraie barre du site
    const pin = $('#bar-pin'), ghost = el('p', 'bar-dock__empty', 'La barre est en bas de l’écran.');
    pin.addEventListener('click', () => {
      const on = !bar.classList.contains('is-pinned');
      bar.classList.toggle('is-pinned', on);
      document.body.classList.toggle('has-bar', on);
      if (on) { dock.append(ghost); document.body.append(bar); } else { ghost.remove(); dock.append(bar); }
      pin.textContent = on ? 'Reprendre la barre ici' : 'Garder la barre en bas de l’écran';
      pin.setAttribute('aria-pressed', on);
    });
  })();

  /* ==================== Reka Shade ==================== */
  (() => {
    // Les vrais préréglages du logiciel (internal/config/defaults.json).
    const PRESETS = {
      'Ultra Vivid': { hue: 0, saturation: 190, vibrance: 170, brightness: 100, contrast: 106 },
      'Neon Nights': { hue: 12, saturation: 165, vibrance: 150, brightness: 100, contrast: 108 },
      'Desert Glow': { hue: 8, saturation: 150, vibrance: 135, brightness: 102, contrast: 104 },
      Cinematic: { hue: -4, saturation: 92, vibrance: 100, brightness: 98, contrast: 112 },
      Noir: { hue: 0, saturation: 0, vibrance: 100, brightness: 100, contrast: 118 },
    };
    const NEUTRAL = { hue: 0, saturation: 100, vibrance: 100, brightness: 100, contrast: 100 };
    const panel = $('#shade-panel');
    const layer = el('div', 'shade-layer'), sight = el('div', 'sight');
    layer.setAttribute('aria-hidden', 'true'); sight.setAttribute('aria-hidden', 'true');
    sight.innerHTML = '<svg viewBox="-30 -30 60 60" width="60" height="60"><g fill="none" stroke="#000" stroke-width="5"><circle r="13"/><path d="M0-24V-3M0 24V3M-24 0H-3M24 0H3"/></g><g fill="none" stroke="#fff" stroke-width="3"><circle r="13"/><path d="M0-23V-4M0 23V4M-23 0H-4M23 0H4"/></g></svg>';
    let look = { ...NEUTRAL }, timer = 0, left = 0;

    // Un bouton rotatif accessible : glisser vers le haut ou le bas, flèches, double-clic = neutre.
    function makeKnob({ label, key, min, max, unit }) {
      const node = el('div', 'knob'), cap = el('span', 'knob__cap'), read = el('span', 'lcd');
      Object.entries({ role: 'slider', tabindex: 0, 'aria-label': label, 'aria-valuemin': min, 'aria-valuemax': max }).forEach(([k, v]) => cap.setAttribute(k, v));
      node.append(cap, el('span', 'knob__label', label), read);
      const render = () => {
        const v = look[key], p = (v - min) / (max - min);
        cap.style.setProperty('--turn', `${-135 + 270 * p}deg`);
        cap.setAttribute('aria-valuenow', Math.round(v));
        cap.setAttribute('aria-valuetext', Math.round(v) + unit);
        read.textContent = `${v < 0 ? '−' : ''}${Math.abs(Math.round(v))}${unit}`;
      };
      const set = (v) => apply({ ...look, [key]: clamp(v, min, max) });
      let y = null;
      cap.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); cap.focus({ preventScroll: true }); cap.setPointerCapture(e.pointerId); y = e.clientY; });
      cap.addEventListener('pointermove', (e) => { if (y === null) return; set(look[key] + ((y - e.clientY) / 220) * (max - min) * (e.shiftKey ? 0.25 : 1)); y = e.clientY; });
      const drop = () => { y = null; };
      cap.addEventListener('pointerup', drop); cap.addEventListener('pointercancel', drop);
      cap.addEventListener('dblclick', () => set(NEUTRAL[key]));
      cap.addEventListener('keydown', (e) => {
        const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 5, PageDown: -5 }[e.key];
        if (d) { e.preventDefault(); set(look[key] + (d * (max - min)) / 60); }
        else if (e.key === 'Home') { e.preventDefault(); set(min); }
        else if (e.key === 'End') { e.preventDefault(); set(max); }
      });
      return { node, render };
    }
    const knobs = [
      makeKnob({ label: 'Saturation', key: 'saturation', min: 0, max: 300, unit: ' %' }),
      makeKnob({ label: 'Teinte', key: 'hue', min: -180, max: 180, unit: '°' }),
    ];
    const presets = Object.entries(PRESETS).map(([name, p]) => { const b = btn('key', name, () => apply({ ...p })); b.setAttribute('aria-pressed', 'false'); return [b, p]; });
    const aim = btn('key key--aim', 'Viseur', () => { const on = !sight.isConnected; if (on) document.body.append(sight); else sight.remove(); aim.setAttribute('aria-pressed', on); });
    aim.setAttribute('aria-pressed', 'false');
    const undo = btn('key', 'Annuler tout', () => reset());

    // Comme dans le logiciel après un changement de résolution : sans réponse au bout de 15 s, retour à la normale.
    const count = el('b', ''), ask = el('div', 'keep', el('p', '', 'Garder ces couleurs sur tout le site ? Retour à la normale dans ', count, ' s.'),
      btn('btn btn--lit', 'Garder', () => stopAsk()), btn('btn', 'Annuler', () => reset()));
    ask.setAttribute('role', 'status');
    const stopAsk = () => { clearInterval(timer); timer = 0; ask.remove(); };
    const startAsk = () => {
      left = 15; count.textContent = left;
      if (timer) return;
      document.body.append(ask);
      timer = setInterval(() => { count.textContent = --left; if (left <= 0) reset(); }, 1000);
    };
    const same = (a, b) => Object.keys(NEUTRAL).every((k) => Math.abs(a[k] - b[k]) < 0.5);
    function apply(next) {
      look = next;
      const flat = same(look, NEUTRAL);
      const f = `hue-rotate(${look.hue}deg) saturate(${look.saturation / 100}) saturate(${look.vibrance / 100}) contrast(${look.contrast / 100}) brightness(${look.brightness / 100})`;
      layer.style.backdropFilter = layer.style.webkitBackdropFilter = f;
      if (flat) { layer.remove(); stopAsk(); } else { if (!layer.isConnected) document.body.append(layer); startAsk(); }
      knobs.forEach((k) => k.render());
      presets.forEach(([b, p]) => b.setAttribute('aria-pressed', same(p, look)));
    }
    function reset() { apply({ ...NEUTRAL }); sight.remove(); aim.setAttribute('aria-pressed', 'false'); }

    panel.append(
      el('div', 'shade__knobs', ...knobs.map((k) => k.node)),
      el('div', 'shade__keys', el('p', 'unit__say', 'Ces boutons règlent la page entière, avec les vrais préréglages du logiciel.'),
        el('div', 'keys', ...presets.map(([b]) => b)), el('div', 'keys', aim, undo)));
    knobs.forEach((k) => k.render());
  })();

  /* ==================== VoicemeeterBG ==================== */
  (() => {
    const panel = $('#vm-panel');
    const ROUTES = ['A1', 'A2', 'B1', 'B2'];
    const DEFAULT_ON = { drums: 'A1 B1', bass: 'A1 B1', chords: 'A1 A2 B1', bed: 'A1', voice: 'A1 B1 B2', chip: 'A1 A2' };
    const faders = [];
    const strips = tracks.map((t) => {
      const range = Object.assign(document.createElement('input'), { type: 'range', min: -60, max: 12, step: 0.5, value: t.db });
      range.setAttribute('aria-label', `Voicemeeter, volume de ${t.name}`);
      range.addEventListener('input', () => Player.setGain(t.id, +range.value));
      faders.push([t.id, range]);
      const routes = ROUTES.map((r) => {
        const b = btn('vmwin__route', r, () => b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'));
        b.setAttribute('aria-pressed', DEFAULT_ON[t.id].includes(r));
        b.setAttribute('aria-label', `Envoyer ${t.name} vers ${r}`);
        return b;
      });
      return el('div', 'vmwin__strip', el('span', 'vmwin__name', t.instrument), el('div', 'vmwin__mid', range, el('div', 'vmwin__routes', ...routes)));
    });
    // Les 24 envois ne comptent que pour un arrêt au clavier ; les flèches passent de l'un à l'autre.
    const routeKeys = strips.flatMap((s) => [...s.querySelectorAll('.vmwin__route')]);
    routeKeys.forEach((b, i) => {
      b.tabIndex = i ? -1 : 0;
      b.addEventListener('keydown', (e) => {
        const d = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -ROUTES.length, ArrowRight: ROUTES.length }[e.key], next = routeKeys[i + d];
        if (!d) return;
        e.preventDefault();
        if (next) { routeKeys.forEach((x) => { x.tabIndex = -1; }); next.tabIndex = 0; next.focus(); }
      });
    });
    Player.on(() => faders.forEach(([id, r]) => { if (+r.value !== Player.state.gain[id]) r.value = Player.state.gain[id]; }));

    const picture = Object.assign(new Image(), { src: 'assets/reka-banner.webp', alt: '', loading: 'lazy', className: 'vmwin__bg' });
    const win = el('div', 'vmwin', el('p', 'vmwin__bar', 'Voicemeeter'), el('div', 'vmwin__body', ...strips), picture);

    const toggle = Object.assign(document.createElement('input'), { type: 'checkbox', checked: true });
    toggle.addEventListener('change', () => { picture.hidden = !toggle.checked; });
    const opacity = Object.assign(document.createElement('input'), { type: 'range', min: 20, max: 100, step: 1, value: 60 });
    const setOpacity = () => { picture.style.opacity = opacity.value / 100; };
    opacity.addEventListener('input', setOpacity); setOpacity();
    const modes = [['smart', 'Intelligent'], ['simple', 'Simple']].map(([v, text]) => {
      const i = Object.assign(document.createElement('input'), { type: 'radio', name: 'vm-mode', value: v, checked: v === 'smart' });
      i.addEventListener('change', () => win.classList.toggle('is-simple', v === 'simple'));
      return el('label', 'pick', i, text);
    });
    const file = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*', className: 'sr' });
    let url = '';
    const use = (f) => { if (!f || !f.type.startsWith('image/')) return; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(f); picture.src = url; };
    file.addEventListener('change', () => use(file.files[0]));
    win.addEventListener('dragover', (e) => e.preventDefault());
    win.addEventListener('drop', (e) => { e.preventDefault(); use(e.dataTransfer.files[0]); });

    panel.append(win, el('div', 'vm-menu',
      el('label', 'pick', toggle, 'Activé'),
      el('div', 'vm-menu__group', el('span', '', 'Mode'), ...modes),
      el('label', 'vm-menu__group', el('span', '', 'Opacité'), opacity),
      el('label', 'btn', 'Choisir l’image…', file)),
      el('p', 'unit__say', 'En mode intelligent, l’image n’apparaît que sur le fond sombre et les commandes restent nettes. Celle que tu choisis ne quitte pas ton navigateur.'));
  })();

  /* ==================== Rekabot ==================== */
  (() => {
    const panel = $('#bot-panel');
    const REPO = `https://github.com/${githubUser}/reka`;
    const DOWNLOAD = ['Télécharger REKA.exe', `${REPO}/releases/latest/download/REKA.exe`];
    // Les vrais textes du bot (Rekabot/config.json)
    const HELP = [
      ['Windows affiche « Windows a protégé votre ordinateur »', 'REKA.exe n’est pas signé numériquement, donc Windows SmartScreen prévient au premier lancement. Clique sur « Informations complémentaires », puis « Exécuter quand même ».'],
      ['Le son craque', 'Remonte le tampon d’un cran dans Réglages → Audio → « Tampon de Voicemeeter ».'],
      ['Comment se font les mises à jour ?', 'Toutes seules. Quand une version est prête, une pastille « Mise à jour » apparaît dans le Master. Un clic, et REKA se remplace puis redémarre en gardant tes réglages.'],
    ];
    const COMMANDS = {
      '/version': ['Dernière version de REKA', async () => {
        const rels = await window.GH.releases('reka').catch(() => null);
        const rel = rels && rels.find((r) => !r.prerelease && !r.draft);
        if (!rel) return { title: 'Version de REKA', text: 'Impossible de lire la dernière version pour le moment. Le lien de téléchargement donne toujours la plus récente.', links: [DOWNLOAD] };
        const exe = rel.assets.find((a) => /^REKA\.exe$/i.test(a.name)) || rel.assets[0];
        const v = rel.tag_name.replace(/^v/, '');
        return {
          title: `REKA ${v}`, text: 'REKA se met à jour toute seule : quand une version est prête, une pastille « Mise à jour » apparaît dans le Master.',
          fields: [['Version', v], ['Publiée', new Date(rel.published_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })], exe && ['Taille', `${Math.round(exe.size / 1048576)} Mo`]].filter(Boolean),
          links: [DOWNLOAD, ['Nouveautés', `${REPO}/blob/main/reaper_mixer/NOUVEAUTES.md`]],
        };
      }],
      '/reka': ['Présentation de REKA', () => ({ title: 'REKA', text: 'Console de mixage complète pour Windows 10 et 11. Voicemeeter pour le son, tes plugins VST pour les effets, une seule fenêtre pour tout piloter. Gratuite, sans compte, un seul fichier à lancer.', links: [DOWNLOAD, ['Documentation', 'https://reka.help/help.html']] })],
      '/installation': ['Installer REKA en 3 étapes', () => ({ title: 'Installer REKA', blocks: [
        ['1. Installe les moteurs', 'Voicemeeter Potato ou Banana pour le son. Pour les effets : REAPER (conseillé), FL Studio ou Equalizer APO, ou le moteur REKA intégré, sans rien installer de plus.'],
        ['2. Lance REKA', 'Télécharge REKA.exe et ouvre-le. Au premier lancement, tu choisis ton édition de Voicemeeter, ton moteur d’effets, puis ton écran.'],
        ['3. Branche les effets (une seule fois, avec REAPER)', 'Réglages → « Ouvrir les préférences audio de REAPER » → Audio system : ASIO → pilote : « Voicemeeter Insert Virtual ASIO ».'],
      ], links: [DOWNLOAD] })],
      '/moteurs': ['Les moteurs d’effets', () => ({ title: 'Moteurs d’effets', text: 'REKA pilote tes effets avec le moteur de ton choix.', blocks: [
        ['REAPER (conseillé)', 'Plugins VST2, VST3 et CLAP : ajout, bypass, interface, déplacement, projets.'],
        ['REKA intégré', 'Plugins VST2 et VST3 chargés par REKA, sans REAPER.'],
        ['FL Studio', 'Lancement et envoi du son ; les effets se règlent dans FL Studio.'],
        ['Equalizer APO', 'Plugins VST2 64 bits, appliqués directement par Windows.'],
        ['Aucun', 'Voicemeeter seul : volumes, routing, VU-mètres.'],
      ] })],
      '/aide': ['Problèmes courants', () => ({ title: 'Aide REKA', blocks: HELP, links: [['Documentation complète', 'https://reka.help/help.html']] })],
    };
    const OTHERS = ['/tarifs', '/ticket', '/licence', '/lien', '/paiement', '/client', '/stats', '/annonce', '/diagnostic', '/panneau'];

    const log = el('div', 'chat__log');
    log.setAttribute('role', 'log');
    log.setAttribute('aria-label', 'Conversation avec Rekabot');
    log.tabIndex = 0;
    const input = Object.assign(document.createElement('input'), { type: 'text', placeholder: 'Tape / pour voir les commandes', autocomplete: 'off', spellcheck: false });
    input.setAttribute('aria-label', 'Commande pour Rekabot');
    const form = el('form', 'chat__form', input, Object.assign(el('button', 'btn', 'Envoyer'), { type: 'submit' }));
    const chips = el('div', 'chat__chips', ...Object.keys(COMMANDS).map((c) => { const b = btn('chat__chip', c, () => run(c)); b.title = COMMANDS[c][0]; return b; }));
    panel.append(el('div', 'chat', el('p', 'chat__top', '# commandes'), log, chips, form));

    const time = () => new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    const face = () => Object.assign(new Image(), { src: 'assets/rekabot.webp', alt: '', width: 40, height: 40, className: 'chat__face' });
    const link = ([text, href]) => { const a = el('a', 'chat__link', text); a.href = href; if (!/\.exe$/.test(href)) { a.target = '_blank'; a.rel = 'noopener'; } return a; };
    const say = (used, ...body) => {
      const row = el('div', 'chat__row', face(), el('div', 'chat__msg',
        used ? el('p', 'chat__used', `Tu as utilisé ${used}`) : '',
        el('p', 'chat__who', el('b', '', 'Rekabot'), el('span', 'chat__tag', 'APP'), el('time', '', time())), ...body));
      log.append(row);
      while (log.children.length > 12) log.firstChild.remove();
      return row;
    };
    // Descendre au dernier message, sans jamais en cacher le début.
    const down = () => { const row = log.lastElementChild; log.scrollTop = Math.min(log.scrollHeight, row.offsetTop - log.offsetTop - 14); };
    async function run(raw) {
      const cmd = raw.trim().toLowerCase().split(/\s+/)[0];
      if (!cmd) return;
      const known = COMMANDS[cmd.startsWith('/') ? cmd : '/' + cmd];
      if (!known) {
        say(OTHERS.includes(cmd) ? cmd : '', el('p', 'chat__text', OTHERS.includes(cmd)
          ? `${cmd} existe sur le vrai bot, pas dans cette démo. Rejoins le Discord pour l’essayer.`
          : `Je ne connais pas « ${raw.trim().slice(0, 40)} ». Essaie ${Object.keys(COMMANDS).join(', ')}.`));
        down();
        return;
      }
      const wait = say(cmd, el('p', 'chat__text chat__wait', 'Rekabot réfléchit…'));
      down();
      const [d] = await Promise.all([known[1](), new Promise((r) => setTimeout(r, 450))]);
      const embed = el('div', 'embed', el('p', 'embed__title', d.title), d.text ? el('p', '', d.text) : '');
      if (d.fields) embed.append(el('dl', 'embed__fields', ...d.fields.map(([k, v]) => el('div', '', el('dt', '', k), el('dd', '', v)))));
      (d.blocks || []).forEach(([k, v]) => embed.append(el('p', 'embed__block', el('b', '', k), document.createElement('br'), v)));
      const only = el('p', 'chat__only', 'Les réponses ne sont visibles que par toi.');
      wait.querySelector('.chat__wait').replaceWith(embed, d.links ? el('p', 'chat__links', ...d.links.map(link)) : '', only);
      down();
    }
    form.addEventListener('submit', (e) => { e.preventDefault(); run(input.value); input.value = ''; });
    say('', el('p', 'chat__text', 'Tape / dans n’importe quel salon pour utiliser une commande, ou clique sur un bouton ci-dessous.'));
  })();
})();
