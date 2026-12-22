// Mini terminal caché : touche ² / ` ou ~ pour l'ouvrir, Échap pour fermer.
(() => {
  const GH = 'https://github.com/' + window.CONFIG.githubUser;
  const { tracks } = window.CONFIG;
  const { fmt } = window.Desk;
  const box = document.createElement('div');
  box.className = 'term';
  box.hidden = true;
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', 'Terminal');
  box.innerHTML = '<div class="term__bar"><b>julien@portfolio:~</b><button type="button" class="term__close">Fermer</button></div>' +
    '<div class="term__out" role="log"></div>' +
    '<label class="term__line"><span class="term__ps">$</span><input spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="Commande"></label>';
  document.body.append(box);
  const out = box.querySelector('.term__out'), input = box.querySelector('input'), ps = box.querySelector('.term__ps');
  const history = [];
  let hi = 0, mode = null, before = null;                    // mode : programme en cours (my_sudo, organized) qui lit les lignes suivantes

  const print = (text, cls) => {
    const p = document.createElement('div');
    if (cls) p.className = cls;
    p.textContent = text;
    out.append(p);
    out.scrollTop = out.scrollHeight;
  };
  const err = (text) => print(text, 'term__err');
  const go = (sel) => { close(); document.querySelector(sel)?.scrollIntoView(); };
  const prompt = (text = '$', secret = false) => { ps.textContent = text; input.type = secret ? 'password' : 'text'; };
  const track = (name) => tracks.find((t) => [t.id, t.tape, t.name, t.instrument].some((x) => x.toLowerCase() === (name || '').toLowerCase()));
  const names = tracks.map((t) => t.tape.replace(' ', '')).join(', ');
  const findTrack = (name) => track(name) || tracks.find((t) => t.tape.replace(' ', '').toLowerCase() === (name || '').toLowerCase());

  /* ---------- my_sudo : mêmes messages que le programme en C ---------- */
  const PASSWORD = 'neonsdeminuit';
  function sudo(args) {
    if (args[0] === '-h' || !args.length || args[0].startsWith('-')) return print('usage: ./my_sudo -h', args[0] === '-h' ? '' : 'term__err');
    let tries = 0;
    prompt('[my_sudo] password for visiteur:', true);
    if (!sudo.told) { sudo.told = true; print('(Indice : le titre du morceau, sans espaces ni accents.)', 'term__dim'); }
    mode = (line) => {
      if (line.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '') === PASSWORD) {
        mode = null; prompt();
        const cmd = args.join(' ');
        if (cmd === 'cat secret.txt') {
          print('Bravo. Tu as trouvé le terminal, le mot de passe et le fichier.');
          print('Écris-moi avec « néons » dans le premier message, je saurai jusqu’où tu as fouillé.');
        } else if (cmd === 'rm -rf /') err('Bien essayé. Le site est toujours là.');
        else exec(cmd);
        return;
      }
      print('Sorry, try again.', 'term__err');
      if (++tries >= 3) { err('my_sudo: 3 incorrect password attempts'); mode = null; prompt(); }
    };
  }

  /* ---------- organized : la même liste chaînée, le même affichage ---------- */
  function organized() {
    let list = null, id = 0;
    const show = (n, end = '') => print(`${n.type} n°${n.id} - "${n.name}"${end}`);
    print('Commandes : add TYPE NOM, del ID, sort TYPE|NAME|ID, disp, exit. Exemple : add ACTUATOR servo', 'term__dim');
    prompt('Workshop >');
    mode = (line) => {
      const [cmd, ...a] = line.trim().split(/[\s,]+/);
      if (!cmd) return;
      if (cmd === 'exit' || cmd === 'quit') { mode = null; prompt(); return; }
      if (cmd === 'add') for (let i = 0; a[i] && a[i + 1]; i += 2) { list = { type: a[i], name: a[i + 1], id: id++, next: list }; show(list, ' added.'); }
      else if (cmd === 'del') a.forEach((x) => { let prev = null, n = list; while (n && n.id !== +x) { prev = n; n = n.next; } if (!n) return; if (prev) prev.next = n.next; else list = n.next; show(n, ' deleted.'); });
      else if (cmd === 'sort') {
        const key = { TYPE: 'type', NAME: 'name' }[(a[0] || '').toUpperCase()] || 'id', all = [];
        for (let n = list; n; n = n.next) all.push(n);
        all.sort((x, y) => (x[key] > y[key] ? 1 : x[key] < y[key] ? -1 : 0));
        list = all.reduceRight((next, n) => ({ ...n, next }), null);
      } else if (cmd === 'disp') for (let n = list; n; n = n.next) show(n);
      else err(`${cmd}: command not found`);
    };
  }

  /* ---------- setting_up : solve_map() ---------- */
  function settingUp([size, pattern]) {
    const n = parseInt(size, 10);
    if (!n || !pattern) return err('Usage: ./setting_up <size> <pattern>   (essaie : ./setting_up 8 ...o....)');
    if (n > 40 || !/^[.o]+$/.test(pattern)) return err('Error: invalid size or pattern');
    const map = Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => pattern[(r * n + c) % pattern.length]));
    const num = map.map((row) => row.map(() => 0));
    let best = [0, 0];
    map.forEach((row, r) => row.forEach((ch, c) => {
      if (ch === '.') num[r][c] = Math.min(num[r][c - 1] || 0, num[r - 1]?.[c] || 0, num[r - 1]?.[c - 1] || 0) + 1;
      if (num[r][c] > num[best[0]][best[1]]) best = [r, c];
    }));
    const k = num[best[0]][best[1]];
    for (let r = 0; r < k; r++) for (let c = 0; c < k; c++) map[best[0] - r][best[1] - c] = 'x';
    map.forEach((row) => print(row.join('')));
  }

  const cmds = {
    help: () => ['Aller à : reka, suite, epitech, stack, reseau, contact, github',
      'Console : play, stop, solo NOM, mute NOM, vol NOM DB, reset',
      'Page : affiche TEXTE, finition bleu|alu|nuit, ls, cat, date, clear, exit',
      'Programmes : ./my_sudo, ./organized, ./setting_up'].forEach((l) => print(l)),
    about: () => print('Julien ROULLET, étudiant à Epitech (Paris). Je développe REKA, une console de mixage pour Windows. Python, C, C#.'),
    whoami: () => print('visiteur (mais bienvenue !)'),
    reka: () => go('#reka'), suite: () => go('#projects'), projects: () => go('#projects'), epitech: () => go('#epitech'),
    stack: () => go('#stack'), reseau: () => go('#activity'), contact: () => go('#contact'),
    github: () => { print('Ouverture de GitHub…'); window.open(GH, '_blank', 'noopener'); },
    play: () => { Player.play(); print('Lecture : Néons de minuit.'); },
    stop: () => { Player.pause(); print('Pause.'); }, pause: () => cmds.stop(),
    solo: ([n]) => { const t = findTrack(n); if (!t) { if (Player.state.solo) { Player.setSolo(null); print('Solo coupé.'); } else err(`Pistes : ${names}`); return; } Player.setSolo(Player.state.solo === t.id ? null : t.id); print(Player.state.solo ? `${t.name} en solo.` : 'Solo coupé.'); },
    mute: ([n]) => { const t = findTrack(n); if (!t) return err(`Pistes : ${names}`); const m = !Player.state.mute[t.id]; Player.setMute(t.id, m); print(m ? `${t.name} coupé.` : `${t.name} rouvert.`); },
    vol: ([n, v]) => { const t = findTrack(n), db = parseFloat((v || '').replace(',', '.')); if (!t || Number.isNaN(db)) return err(`vol NOM DB, de -60 à +12. Pistes : ${names}`); Player.setGain(t.id, Math.min(12, Math.max(-60, db))); print(`${t.name} : ${fmt(Player.state.gain[t.id])} dB`); },
    reset: () => { document.querySelector('.key--reset')?.click(); print('Console remise comme au départ.'); },
    affiche: (a) => { const text = a.join(' ').slice(0, 24); document.dispatchEvent(new CustomEvent('sign', { detail: text })); print(text ? `L’enseigne affiche « ${text} ». Tape affiche seul pour revenir au nom.` : 'L’enseigne affiche de nouveau mon nom.'); },
    finition: ([f]) => { const r = document.querySelector(`#finish input[value="${CSS.escape(f || '')}"]`); if (!r) return err('finition bleu, finition alu ou finition nuit'); r.click(); print(`Finition ${f}.`); },
    theme: (a) => cmds.finition(a),
    ls: () => print('my_sudo*  organized*  setting_up*  reka/  secret.txt'),
    cat: ([f]) => (f === 'secret.txt' ? err('cat: secret.txt: Permission non accordée') : err(f ? `cat: ${f}: Aucun fichier de ce nom` : 'cat FICHIER')),
    sudo: (a) => { print('sudo n’est pas installé ici, mais j’ai écrit le mien.', 'term__dim'); sudo(a); },
    './my_sudo': sudo, './organized': organized, './setting_up': settingUp, my_sudo: sudo, organized, setting_up: settingUp,
    date: () => print(new Date().toLocaleString('fr-FR')),
    echo: (a) => print(a.join(' ')),
    clear: () => out.replaceChildren(),
    exit: () => close(),
  };
  function exec(line) {
    const [name, ...args] = line.trim().split(/\s+/), fn = Object.hasOwn(cmds, name.toLowerCase()) && cmds[name.toLowerCase()];
    if (fn) fn(args); else err(`commande introuvable : ${name}. Tape help.`);
  }
  const run = (raw) => {
    const secret = input.type === 'password';
    print(`${ps.textContent} ${secret ? '' : raw.trim()}`, 'term__cmd');
    if (mode) return mode(raw);
    if (!raw.trim()) return;
    history.push(raw.trim()); hi = history.length;
    exec(raw);
  };

  function open(line) {
    if (box.hidden) before = document.activeElement;
    box.hidden = false;
    if (!out.childElementCount) print('Bienvenue. Tape help pour la liste des commandes.');
    input.focus({ preventScroll: true });
    if (line) { mode = null; prompt(); run(line); }
  }
  function close() { box.hidden = true; mode = null; prompt(); before?.focus?.({ preventScroll: true }); }
  window.Terminal = { open };

  document.querySelectorAll('[data-term]').forEach((b) => b.addEventListener('click', () => open(b.dataset.term)));
  box.querySelector('.term__close').addEventListener('click', close);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { const v = input.value; input.value = ''; run(v); }
    else if (e.key === 'ArrowUp' && hi > 0 && !mode) { input.value = history[--hi]; e.preventDefault(); }
    else if (e.key === 'ArrowDown' && !mode) { hi = Math.min(hi + 1, history.length); input.value = history[hi] || ''; }
    else if (e.key === 'c' && e.ctrlKey && mode) { print('^C'); mode = null; prompt(); input.value = ''; }
  });
  box.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
  document.addEventListener('keydown', (e) => {
    const typing = /INPUT|TEXTAREA/.test(document.activeElement?.tagName) && document.activeElement.type !== 'radio' && document.activeElement.type !== 'range';
    if (['²', '`', '~', 'Dead'].includes(e.key) && (e.key !== 'Dead' || e.code === 'Backquote') && (!typing || e.target === input)) {
      e.preventDefault();
      box.hidden ? open() : close();
    }
  });
})();
