// ⇩ Tout ce qui se modifie facilement est ici.
window.CONFIG = {
  // Ton pseudo GitHub : étoiles, téléchargements, dépôts et activité en découlent.
  githubUser: '1337133713377',

  // Ton e-mail public. Vide : la prise « E-mail » n'apparaît que si ton profil GitHub en affiche un.
  email: '',

  // Les personnes avec qui tu travailles : pseudo GitHub, prénom affiché, lien avec toi.
  network: [
    { login: 'Underspace1', name: 'Mikael', role: 'Collaborateur' },
  ],

  // Dépôts publics à ne pas montrer dans « Arrivés depuis sur GitHub » (exercices, essais, forks…).
  hiddenRepos: ['w', 'blablabla', 'my_radar', 'phoenix', 'phoenix02', 'phoenix03'],

  // Les six pistes de la console, de gauche à droite. Chaque projet joue un instrument.
  //   id     : instrument du moteur audio (js/audio.js), ne pas changer
  //   tape   : nom écrit au feutre sur le ruban ; sign : nom affiché sur l'enseigne en solo
  //   cap    : couleur du capuchon ; db : position du fader au départ
  tracks: [
    {
      id: 'drums', instrument: 'Batterie', tape: 'REKA', sign: 'REKA', cap: '#2f9d5c', db: 0,
      name: 'REKA',
      text: 'Une console de mixage pour Windows 10 et 11. Elle pilote Voicemeeter, charge tes plugins VST et synchronise ton micro avec Discord, dans une seule fenêtre.',
      stack: 'Python, Qt, C++ et Lua',
      mix: 'Ici, elle joue la batterie : tout le reste se cale dessus.',
      links: [['En détail', '#reka'], ['Télécharger REKA.exe', 'https://github.com/1337133713377/reka/releases/latest/download/REKA.exe']],
    },
    {
      id: 'bass', instrument: 'Basse', tape: 'Taskbar', sign: 'TASKBAR', cap: '#3b82f6', db: -2,
      name: 'REKA Taskbar',
      text: 'Une barre des tâches pour Windows, reliée à la console. Si une mise à jour ne démarre pas, l\'ancienne version revient toute seule.',
      stack: 'Python, Qt et Win32',
      mix: 'Ici, elle joue la basse : on la remarque surtout quand elle manque.',
      links: [['Essayer', '#taskbar'], ['Code source', 'https://github.com/1337133713377/Rekataskbar']],
    },
    {
      id: 'chords', instrument: 'Accords', tape: 'Shade', sign: 'REKA SHADE', cap: '#8b5cf6', db: -2,
      name: 'Reka Shade',
      text: 'Règle les couleurs de l\'écran, affiche un viseur et étire la résolution sans jamais toucher au jeu : tout passe par Windows et le pilote graphique.',
      stack: 'Go, Vue et TypeScript',
      mix: 'Ici, elle joue les accords : ce sont eux qui donnent la couleur.',
      links: [['Essayer', '#shade'], ['Code source', 'https://github.com/1337133713377/rekashade']],
    },
    {
      id: 'bed', instrument: 'Fond', tape: 'VM BG', sign: 'VOICEMEETERBG', cap: '#e9e7de', db: -7,
      name: 'VoicemeeterBG',
      text: 'Pose une image de fond sur Voicemeeter, qui ne le permet pas. Un calque transparent suit la fenêtre et laisse passer tous les clics.',
      stack: 'C# et Win32',
      mix: 'Ici, il joue le fond : un souffle de vinyle et une note tenue, derrière les autres.',
      links: [['Essayer', '#voicemeeterbg'], ['Code source', 'https://github.com/1337133713377/voicemeeterBG']],
    },
    {
      id: 'voice', instrument: 'Voix', tape: 'Rekabot', sign: 'REKABOT', cap: '#d6ad45', db: -5,
      name: 'Rekabot',
      text: 'Le bot du Discord de REKA. Il donne la dernière version, aide à l\'installation, ouvre des tickets et annonce les paiements Stripe.',
      stack: 'JavaScript, Node.js et discord.js',
      mix: 'Ici, il chante. C\'est un robot, ça s\'entend.',
      links: [['Essayer', '#rekabot'], ['Code source', 'https://github.com/1337133713377/Rekabot']],
    },
    {
      id: 'chip', instrument: '8-bit', tape: 'my_hunter', sign: 'MY_HUNTER', cap: '#e2632c', db: -8,
      name: 'my_hunter',
      text: 'Un jeu de tir écrit en C avec la CSFML, à Epitech. Des avions traversent l\'écran, un clic les abat.',
      stack: 'C et CSFML',
      mix: 'Ici, il joue la mélodie 8-bit. Chaque avion abattu s\'entend dans le morceau.',
      links: [['Jouer', '#my_hunter'], ['Code source', 'https://github.com/1337133713377/My_hunter']],
    },
  ],
  master: -6,
};
