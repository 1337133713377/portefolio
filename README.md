# Portfolio de Julien ROULLET

<https://jul1en.pro> : une page noire, un titre, un rectangle, trois phrases. Le rectangle est le même du début à la fin : il part de l'avatar et devient chaque projet en passant par une mosaïque.

Site statique, sans étape de build ni dépendance : du HTML, du CSS et du JavaScript écrits à la main. Le style suit celui de [reka.help](https://reka.help).

## Voir en local

```bash
python3 -m http.server 8000
```

Puis ouvre <http://localhost:8000>.

## Modifier

| Pour changer… | C'est dans… |
| --- | --- |
| les textes, les liens, l'e-mail de contact, les personnes du réseau | `index.html` |
| le pseudo GitHub, les dépôts masqués | le début de `js/main.js` |
| les couleurs, les tailles, la distance entre deux scènes | le début de `style.css` |

Pour ajouter un projet, copie une `<section class="scene">` dans `index.html`, change ses textes et son image, puis ajoute son lien dans le menu. Le reste suit tout seul.

Après une modification du CSS ou d'un script, change le numéro `?v=…` dans `index.html` et `404.html` : les navigateurs rechargent alors les fichiers.

## Comment c'est rangé

| Fichier | Rôle |
| --- | --- |
| `js/frame.js` | Le rectangle : défilement, changement de forme, mosaïque |
| `js/main.js` | Le menu du téléphone et les données GitHub |
| `js/terminal.js` | Le terminal caché |

La version de REKA, les nouveaux dépôts et le dernier envoi de code viennent de GitHub au chargement. Les réponses sont gardées une heure dans le navigateur. Si GitHub ne répond pas, la page reste complète, sans ces trois informations.

Sans JavaScript, avec les animations réduites ou sur un écran très bas, les scènes s'empilent les unes sous les autres.

La police est [Open Sans](https://fonts.google.com/specimen/Open+Sans), sous licence SIL Open Font License 1.1.
