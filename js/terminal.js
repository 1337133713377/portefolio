// Mini terminal caché : touche ² ` ou ~ pour l'ouvrir, Échap pour fermer.
(() => {
  const box = document.createElement('div');
  box.className = 'term';
  box.hidden = true;
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', 'Terminal');
  box.innerHTML = '<div class="term__out" role="log"></div><label class="term__line"><span>$</span><input spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="Commande"></label>';
  document.body.append(box);
  const out = box.querySelector('.term__out'), input = box.querySelector('input');
  const history = [];
  let hi = 0, before = null;

  const print = (text, cls = '') => {
    out.append(Object.assign(document.createElement('div'), { textContent: text, className: cls }));
    out.scrollTop = out.scrollHeight;
  };
  const go = (hash) => () => { close(); document.querySelector(`.nav a[href="${hash}"]`).click(); };

  const cmds = {
    help: () => print('reka, taskbar, shade, rekabot, my_hunter, contact, github, about, whoami, ls, cat, sudo, date, clear, exit'),
    about: () => print('Julien ROULLET, étudiant à Epitech (Paris). Je développe REKA, une console de mixage pour Windows. Python, C, C#.'),
    whoami: () => print('visiteur (mais bienvenue !)'),
    reka: go('#reka'), taskbar: go('#taskbar'), shade: go('#shade'), rekabot: go('#rekabot'), my_hunter: go('#my_hunter'), contact: go('#contact'),
    github: () => { print('Ouverture de GitHub…'); window.open('https://github.com/1337133713377', '_blank', 'noopener'); },
    ls: () => print('reka/  taskbar/  shade/  rekabot/  my_hunter/  secret.txt'),
    cat: (file) => print(file === 'secret.txt' ? 'Bien joué ! Tu as trouvé le terminal caché.' : `cat : ${file || '?'} : aucun fichier de ce nom`),
    sudo: () => print('Bien essayé. Tu n’es pas dans le fichier sudoers.'),
    date: () => print(new Date().toLocaleString('fr-FR')),
    clear: () => out.replaceChildren(),
    exit: () => close(),
  };
  const run = (line) => {
    print('$ ' + line, 'is-cmd');
    if (!line) return;
    history.push(line); hi = history.length;
    const [name, ...args] = line.split(/\s+/), cmd = name.toLowerCase();
    if (Object.hasOwn(cmds, cmd)) cmds[cmd](args.join(' ')); else print(`commande introuvable : ${name}. Tape help.`);
  };

  function open() {
    before = document.activeElement;
    box.hidden = false;
    if (!out.childElementCount) print('Bienvenue. Tape help pour la liste des commandes.');
    input.focus({ preventScroll: true });
  }
  function close() { box.hidden = true; before?.focus?.({ preventScroll: true }); }

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { run(input.value.trim()); input.value = ''; }
    else if (e.key === 'ArrowUp' && hi > 0) { input.value = history[--hi]; e.preventDefault(); }
    else if (e.key === 'ArrowDown') { hi = Math.min(hi + 1, history.length); input.value = history[hi] || ''; }
    else if (e.key === 'Escape') close();
  });
  document.addEventListener('keydown', (e) => {
    if (!['²', '`', '~'].includes(e.key) && !(e.key === 'Dead' && e.code === 'Backquote')) return;
    e.preventDefault();
    if (box.hidden) open(); else close();
  });
})();
