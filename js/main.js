// Menu du téléphone, et ce qui vient de GitHub : version de REKA, nouveaux dépôts, dernier envoi, liens du profil.

// ⇩ Ton pseudo GitHub.
const GITHUB_USER = '1337133713377';
// Dépôts publics à ne pas ajouter à « Autres projets » (exercices, essais…).
const HIDDEN_REPOS = ['w', 'blablabla', 'my_radar', 'phoenix', 'phoenix02', 'phoenix03'];

const $ = (s) => document.querySelector(s);

/* ---------- Menu ---------- */

const nav = $('.nav'), toggle = $('.menu-toggle');
const setMenu = (open) => { nav.classList.toggle('is-open', open); toggle.setAttribute('aria-expanded', open); };
toggle.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
nav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav.classList.contains('is-open')) { setMenu(false); toggle.focus(); } });

/* ---------- GitHub ---------- */

// Sans compte, l'API GitHub limite chaque visiteur à 60 requêtes par heure (3 par visite ici).
// Les réponses sont donc gardées 1 h dans le navigateur, et réutilisées si GitHub refuse.
async function github(path) {
  const key = 'gh:' + path;
  let cached = null;
  try { cached = JSON.parse(localStorage.getItem(key)); } catch (e) {}
  if (cached && Date.now() - cached.t < 60 * 60 * 1000) return cached.data;
  try {
    const r = await fetch('https://api.github.com/' + path);
    if (!r.ok) throw new Error(`${r.status} ${path}`);
    const data = await r.json();
    try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), data })); } catch (e) {}
    return data;
  } catch (e) {
    if (cached) return cached.data;                         // périmé, mais mieux que rien
    throw e;
  }
}
const quiet = (e) => console.info('GitHub indisponible :', e.message);  // la page reste complète sans ces données

const link = (text, href) => Object.assign(document.createElement('a'), { textContent: text, href });

github(`repos/${GITHUB_USER}/reka/releases/latest`).then((r) => { $('#version').textContent = r.tag_name; }).catch(quiet);

github(`users/${GITHUB_USER}/repos?per_page=100&sort=pushed`).then((repos) => {
  const hidden = new Set([GITHUB_USER, ...HIDDEN_REPOS].map((n) => n.toLowerCase()));
  const shown = repos.filter((r) => !r.fork && !r.archived && r.size && !hidden.has(r.name.toLowerCase()));

  // Nouveaux dépôts : ceux qu'aucun lien de la page ne montre encore.
  const known = new Set([...document.querySelectorAll('a[href^="https://github.com/"]')].map((a) => a.pathname.split('/')[2]?.toLowerCase()));
  shown.filter((r) => !known.has(r.name.toLowerCase())).slice(0, 5).forEach((r) => {
    const li = document.createElement('li'), text = document.createElement('span');
    text.textContent = r.description || r.language || '';
    li.append(link(r.name, r.html_url), ' ', text);
    $('#repos').append(li);
  });

  // Dernier envoi de code.
  if (!shown.length) return;
  const hours = (Date.now() - new Date(shown[0].pushed_at)) / 36e5, days = hours / 24;
  const [n, unit] = hours < 1 ? [0, 'hour'] : hours < 24 ? [hours, 'hour'] : days < 31 ? [days, 'day'] : [days / 30.4, 'month'];
  const when = n ? new Intl.RelativeTimeFormat('fr').format(-Math.round(n), unit) : 'il y a moins d’une heure';
  $('#last-push').textContent = `Dernier envoi de code\u00a0: ${shown[0].name}, ${when}`;
}).catch(quiet);

// Liens ajoutés au contact quand le profil GitHub en donne. Seuls http(s) et mailto passent : pas de javascript:.
github(`users/${GITHUB_USER}`).then((user) => {
  const add = (text, href) => $('#profiles').append(' ', link(text, href));
  if (user.email) add('E-mail', 'mailto:' + user.email);
  if (user.twitter_username) add('X', 'https://x.com/' + encodeURIComponent(user.twitter_username));
  let site = null;
  try { site = new URL(user.blog.includes('://') ? user.blog : 'https://' + user.blog); } catch (e) {}
  if (site && /^https?:$/.test(site.protocol) && !/(^|\.)(reka\.help|jul1en\.pro|github\.com)$/.test(site.hostname)) add(site.hostname.replace(/^www\./, ''), site.href);
}).catch(quiet);
