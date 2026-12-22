# Portfolio de Julien ROULLET

<https://jul1en.pro> : un portfolio en forme de console de mixage. Chaque projet est une piste du morceau « Néons de minuit », qu'on mixe directement dans la page.

Site statique, sans étape de build ni dépendance : du HTML, du CSS et du JavaScript écrits à la main.

## Voir en local

```bash
python3 -m http.server 8000
```

Puis ouvre <http://localhost:8000>.

## Modifier

| Pour changer… | C'est dans… |
| --- | --- |
| l'e-mail de contact, le pseudo GitHub, les personnes du réseau, les dépôts masqués | `js/config.js` |
| les six pistes : nom, couleur, volume de départ, texte de la fiche | `js/config.js` |
| les textes des sections | `index.html` |
| les couleurs des trois finitions | le début de `style.css` |
| le morceau (accords, basse, batterie, mélodies) | `js/audio.js` |

Après une modification du CSS ou d'un script, change le numéro `?v=…` dans `index.html` et `404.html` : les navigateurs rechargent alors les fichiers.

Les nouveaux dépôts publics apparaissent seuls dans la page. Pour en cacher un, ajoute son nom à `hiddenRepos`.

## Comment c'est rangé

| Fichier | Rôle |
| --- | --- |
| `js/config.js` | Tout ce qui se règle facilement |
| `js/sign.js` | L'enseigne : des lettres faites de VU-mètres |
| `js/audio.js` | Le synthétiseur et le morceau, calculés en direct avec Web Audio |
| `js/mixer.js` | Les faders et les VU-mètres (mêmes lois que dans REKA) |
| `js/main.js` | L'accueil : lecture, solo, finitions, photo |
| `js/github.js` | Les données GitHub et la partition des contributions |
| `js/reka.js` | Les thèmes de REKA et l'hôte de plugins qu'on fait planter |
| `js/suite.js` | Les démos : REKA Taskbar, Reka Shade, VoicemeeterBG, Rekabot |
| `js/epitech.js` | `my_hunter`, `setting_up` et la matrice des compétences |
| `js/contact.js` | Le câble à brancher |
| `js/terminal.js` | Le terminal caché |

## Données GitHub

La version, les téléchargements, les étoiles, les nouveaux dépôts et l'activité viennent de GitHub au chargement. Sans compte, GitHub limite chaque visiteur à 60 requêtes par heure : les réponses sont gardées une heure dans son navigateur. Si GitHub ne répond pas, ces blocs se masquent et le reste de la page fonctionne.

## Polices

[B612](https://b612-font.com), dessinée pour les écrans de cockpit d'Airbus, et [Covered By Your Grace](https://fonts.google.com/specimen/Covered+By+Your+Grace) pour le feutre. Toutes deux sont sous licence SIL Open Font License 1.1.
