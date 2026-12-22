// Tout ce qui vient de GitHub : version, téléchargements, étoiles, nouveaux dépôts, réseaux et activité.
(() => {
  const $ = (s) => document.querySelector(s);
  const { el, clamp } = window.Desk;
  const { githubUser, email, network, hiddenRepos } = window.CONFIG;
  const fr = (n) => n.toLocaleString('fr-FR');
  // Les données de GitHub sont écrites par des utilisateurs : seuls les liens http(s) passent (pas de javascript:).
  const safeUrl = (u) => {
    try { const url = new URL(u.includes('://') ? u : 'https://' + u); return /^https?:$/.test(url.protocol) ? url.href : null; } catch { return null; }
  };

  /* ---------- Requêtes ---------- */
  // Sans compte, l'API GitHub limite chaque visiteur à 60 requêtes par heure (4 par visite ici).
  // Les réponses sont donc gardées 1 h dans le navigateur, et réutilisées si GitHub refuse.
  const TTL = 60 * 60 * 1000, inflight = new Map();
  const getJSON = (url) => { if (!inflight.has(url)) inflight.set(url, fetchJSON(url)); return inflight.get(url); };
  async function fetchJSON(url) {
    const key = 'gh-cache:' + url;
    let cached = null;
    try { cached = JSON.parse(localStorage.getItem(key)); } catch (e) {}
    if (cached && Date.now() - cached.t < TTL) return cached.data;
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      const data = await r.json();
      try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), data })); } catch (e) {}
      return data;
    } catch (e) {
      if (cached) return cached.data;                       // périmé, mais mieux que rien
      throw e;
    }
  }
  const api = (path) => getJSON('https://api.github.com/' + path);
  const enc = encodeURIComponent;
  window.GH = {
    user: (login) => api(`users/${enc(login)}`),
    repos: (login) => api(`users/${enc(login)}/repos?per_page=100&sort=pushed`),
    releases: (repo) => api(`repos/${enc(githubUser)}/${enc(repo)}/releases?per_page=100`),
    year: (login) => getJSON(`https://github-contributions-api.jogruber.de/v4/${enc(login)}?y=last`),
  };
  const GH = window.GH;
  const quiet = (e) => { console.info('GitHub indisponible :', e.message); };

  /* ---------- Compteurs de REKA ---------- */
  const show = (id, text) => { $(id).textContent = text; $('#counters').hidden = false; };
  GH.releases('reka').then((rels) => {
    const total = rels.flatMap((r) => r.assets).filter((a) => /\.exe$/i.test(a.name)).reduce((s, a) => s + a.download_count, 0);
    const last = rels.find((r) => !r.prerelease && !r.draft && /^v?\d/.test(r.tag_name)) || rels[0];
    if (last) show('#reka-version', last.tag_name.replace(/^v/, ''));
    show('#reka-downloads', fr(total));
  }).catch(quiet);

  /* ---------- Dépôts : étoiles de REKA, et ceux qui ne sont pas encore présentés sur la page ---------- */
  GH.repos(githubUser).then((repos) => {
    const reka = repos.find((r) => r.name.toLowerCase() === 'reka');
    if (reka) show('#reka-stars', fr(reka.stargazers_count));
    // déjà liés dans la page, dépôt de profil et dépôts masqués dans js/config.js
    const known = new Set([...document.querySelectorAll('a[href^="https://github.com/"]')].map((a) => a.pathname.split('/')[2]?.toLowerCase()).filter(Boolean));
    [githubUser, ...hiddenRepos].forEach((n) => known.add(n.toLowerCase()));
    const fresh = repos.filter((r) => !r.fork && !r.archived && r.size > 0 && !known.has(r.name.toLowerCase())).slice(0, 6);
    if (!fresh.length) return;
    $('#fresh-list').replaceChildren(...fresh.map((r) => {
      const a = el('a', '', r.name);
      Object.assign(a, { href: r.html_url, target: '_blank', rel: 'noopener' });
      const home = r.homepage && safeUrl(r.homepage);
      const site = home ? Object.assign(el('a', '', 'Voir le site'), { href: home, target: '_blank', rel: 'noopener' }) : '';
      return el('li', '', el('h4', '', a), el('p', '', r.description || 'Pas encore de description.'), el('p', 'fresh__meta', [r.language, `${fr(r.stargazers_count)} étoile${r.stargazers_count > 1 ? 's' : ''}`].filter(Boolean).join(', '), ' ', site));
    }));
    $('#fresh').hidden = false;
  }).catch(quiet);

  /* ---------- Réseaux du profil : liens de l'accueil et prises du contact ---------- */
  const addLink = (name, href) => {
    const props = href.startsWith('mailto:') ? { href } : { href, target: '_blank', rel: 'noopener' };
    if (!document.querySelector(`#jacks a[href="${CSS.escape(href)}"]`)) {
      $('#jacks').append(el('li', '', Object.assign(el('a', 'jack', el('span', 'jack__hole'), el('span', 'jack__name', name)), props)));
      $('#socials').append(el('li', '', Object.assign(el('a', '', name), props)));
      document.dispatchEvent(new Event('jacks'));
    }
  };
  if (email) addLink('E-mail', 'mailto:' + email);
  GH.user(githubUser).then((user) => {
    if (user.email && !email) addLink('E-mail', 'mailto:' + user.email);
    if (user.twitter_username) addLink('X', `https://x.com/${enc(user.twitter_username)}`);
    const blog = user.blog && safeUrl(user.blog);
    if (blog && !/^(www\.)?(reka\.help|jul1en\.pro|github\.com)$/.test(new URL(blog).hostname)) addLink(new URL(blog).hostname.replace(/^www\./, ''), blog);
  }).catch(quiet);

  /* ---------- Une année de contributions, comme des pistes dans un séquenceur ---------- */
  const people = [{ login: githubUser, name: 'Julien', role: 'C’est moi', avatar: 'assets/avatar.webp', cap: '#3b82f6' }, ...network.map((p, i) => ({ cap: ['#d6ad45', '#5cc8c2', '#8b5cf6'][i % 3], ...p }))];
  const SCALE = [0, 3, 5, 7, 10];                           // ré mineur pentatonique
  const STEPS = 14;                                         // hauteurs possibles, sur presque trois octaves
  const day = (s) => new Date(s + 'T00:00:00');
  const longDay = (s) => day(s).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

  Promise.allSettled(people.map((p) => GH.year(p.login))).then((results) => {
    const lanes = people.map((p, i) => ({ ...p, days: results[i].status === 'fulfilled' ? results[i].value.contributions : null })).filter((l) => l.days && l.days.some((d) => d.count));
    if (!lanes.length) {                                    // service en panne : la section disparaît, avec son lien
      $('#activity').hidden = true;
      document.querySelectorAll('a[href="#activity"]').forEach((a) => { a.hidden = true; });
      return;
    }
    // On coupe le silence du début : la partition commence au premier jour d'activité (deux mois au minimum).
    const length = Math.min(...lanes.map((l) => l.days.length));
    lanes.forEach((l) => { l.days = l.days.slice(-length); });
    const firstDay = Math.min(...lanes.map((l) => l.days.findIndex((d) => d.count)));
    const from = Math.max(0, Math.min(firstDay - 2, length - 60)), days = length - from;
    lanes.forEach((l) => {
      l.days = l.days.slice(from);
      l.total = l.days.reduce((s, d) => s + d.count, 0);
      l.active = l.days.filter((d) => d.count).length;
      l.best = l.days.reduce((a, b) => (b.count > a.count ? b : a));
      l.height = (d) => (d.count ? Math.round(1 + (Math.log(1 + d.count) / Math.log(1 + l.best.count)) * (STEPS - 2)) : 0);
    });
    draw(lanes, days);
  });

  function draw(lanes, days) {
    const root = $('#network');
    const months = [];
    lanes[0].days.forEach((d, i) => { if (d.date.endsWith('-01') || (i === 0 && +d.date.slice(8) < 20)) months.push([i, day(d.date).toLocaleDateString('fr-FR', { month: innerWidth < 1024 ? 'short' : 'long' })]); });
    const ruler = el('div', 'lane lane--ruler', el('span', ''), el('div', 'lane__roll', ...months.map(([i, m]) => { const s = el('span', '', m); s.style.left = (100 * i) / days + '%'; return s; })));
    ruler.setAttribute('aria-hidden', 'true');
    const tip = el('p', 'lanes__tip');

    const views = lanes.map((l) => {
      const url = `https://github.com/${enc(l.login)}`;
      const face = Object.assign(new Image(), { src: l.avatar || `${url}.png?size=160`, alt: '', width: 56, height: 56, loading: 'lazy' });
      const canvas = el('canvas', 'lane__notes');
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', `${fr(l.total)} contributions de ${l.name} en ${l.active} jours, avec un record de ${fr(l.best.count)} le ${longDay(l.best.date)}.`);
      const roll = el('div', 'lane__roll', canvas);
      root.append(el('div', 'lane', el('div', 'lane__who', face,
        el('div', '', el('h3', '', Object.assign(el('a', '', l.name), { href: url, target: '_blank', rel: 'noopener' })), el('p', '', l.role), el('p', '', `${fr(l.total)} contributions`))), roll));
      const view = { l, canvas, head: -1 };
      view.paint = () => {
        const dpr = Math.min(3, devicePixelRatio || 1), r = canvas.getBoundingClientRect(), w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
        if (!w) return;
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
        const g = canvas.getContext('2d'), cw = w / days, rh = h / STEPS, nh = Math.max(2 * dpr, rh * 0.62);
        g.clearRect(0, 0, w, h);
        g.fillStyle = 'rgb(255 255 255 / .07)';
        months.forEach(([i]) => g.fillRect(Math.round(i * cw), 0, dpr, h));
        l.days.forEach((d, i) => {
          const k = l.height(d);
          if (!k) return;
          const x = i * cw, y = h - (k + 0.5) * rh, near = view.head >= 0 ? Math.max(0, 1 - Math.abs(view.head - i - 0.5) / 3) : 0;
          g.fillStyle = view.head >= i && near > 0 ? '#fff' : l.cap;
          g.globalAlpha = view.head >= 0 ? (view.head >= i ? 1 : 0.45) : 1;
          g.fillRect(x, y, Math.max(2 * dpr, cw - dpr), nh);
          g.globalAlpha *= 0.22;
          g.fillRect(x, y + nh, Math.max(2 * dpr, cw - dpr), h - y - nh);
        });
        g.globalAlpha = 1;
        if (view.head >= 0) { g.fillStyle = '#ff5a4d'; g.fillRect(Math.round(view.head * cw), 0, 2 * dpr, h); }
      };
      new ResizeObserver(view.paint).observe(canvas);
      const point = (e) => {
        const r = canvas.getBoundingClientRect(), i = clamp(Math.floor(((e.clientX - r.left) / r.width) * days), 0, days - 1), d = l.days[i];
        tip.textContent = `${l.name}, ${longDay(d.date)} : ${d.count ? `${fr(d.count)} contribution${d.count > 1 ? 's' : ''}` : 'pause'}`;
      };
      canvas.addEventListener('pointermove', point);
      canvas.addEventListener('pointerdown', point);
      canvas.addEventListener('pointerleave', () => { tip.textContent = idle; });
      return view;
    });
    const top = lanes[0], idle = `Record de ${top.name} : ${fr(top.best.count)} contributions le ${longDay(top.best.date)}.`;
    tip.textContent = idle;
    root.append(ruler, tip);

    /* Écouter : un jour par double croche, chacun de son côté de la stéréo */
    const listen = $('#listen');
    let clock = null, wasPlaying = false;
    const stop = () => { clock = null; Ticker.remove(job); listen.setAttribute('aria-pressed', 'false'); listen.textContent = 'Écouter'; views.forEach((v) => { v.head = -1; v.paint(); }); };
    const job = () => {
      if (!clock) return false;
      const head = (clock.now() - clock.start) / Player.STEP;
      if (head > days + 4) { stop(); return false; }
      views.forEach((v) => { v.head = Math.max(0, head); v.paint(); });
      return true;
    };
    listen.addEventListener('click', async () => {
      if (clock) { Player.hush(); stop(); return; }
      const notes = views.flatMap(({ l }, i) => l.days.map((d, k) => {
        const h = l.height(d);
        if (!h) return null;
        const midi = 57 + 5 + 12 * Math.floor((h - 1) / 5) + SCALE[(h - 1) % 5];
        return { delay: k, midi: midi - (i % 2 ? 12 : 0), velocity: 0.45 + (0.55 * h) / STEPS, side: views.length > 1 ? (i % 2 ? 0.6 : -0.6) : 0 };
      }).filter(Boolean));
      listen.setAttribute('aria-pressed', 'true');
      listen.textContent = 'Arrêter';
      clock = await Player.phrase(notes, days);
      Ticker.add(job);
    });
  }
})();
