# LyricsGuessr

Un jeu de devinettes musicales inspiré de [Pedantle](https://pedantle.certitudes.org/).
Les paroles sont là, mais les mots sont cachés. À toi de retrouver la chanson,
une proposition à la fois.

Une interface en anglais, une direction artistique en noir et blanc et un site
entièrement statique : HTML, CSS, JavaScript et quelques fichiers JSON.
Sans framework, sans base de données, sans compilation.

![LyricsGuessr — Uncover the lyrics. Find the song.](assets/share.png)

## Démo

<https://lyrics-guessr.thomaspericoi.com/>

## Fonctionnalités

- Défi quotidien commun à tous les joueurs.
- Mode aléatoire avec une URL partageable par chanson.
- Paroles, titre et artiste à découvrir mot par mot.
- Équivalences pour les conjugaisons, pluriels et variantes courantes.
- Contractions acceptées avec ou sans apostrophe selon les équivalences.
- Historique des propositions et doublons gratuits.
- Mise en évidence des nouveaux mots pendant cinq secondes.
- Indices progressifs et possibilité d'abandonner avec confirmation.
- Sauvegarde automatique dans le navigateur.
- Partage du résultat sans révéler la réponse.
- Liens vers les plateformes musicales après la partie.
- Éditeur de chansons avec export JSON.
- Interface responsive, navigation clavier et préférences de mouvement respectées.

## Comment jouer

Saisis un mot pour révéler ses occurrences dans les paroles, le titre et le nom
de l'artiste. La partie est gagnée lorsque tous les mots du titre sont trouvés.
Trouver l'artiste est une aide, pas une condition de victoire.

Chaque nouvelle proposition valide compte comme un essai, même si elle ne
révèle rien. Les répétitions et les variantes équivalentes déjà découvertes
ne coûtent aucun essai supplémentaire.

La ponctuation reste visible. Un clic sur un mot masqué affiche son nombre de
caractères ; un seul compteur peut être affiché à la fois. Les contractions
comme `don't` sont acceptées en un essai et révèlent leurs fragments `don` et `t`.
Les propositions contenant plusieurs mots séparés par des espaces sont refusées.

Le compteur **words found** concerne uniquement les mots des paroles trouvés
par le joueur, en comptant chaque occurrence. Il exclut le titre, l'artiste et
les mots révélés uniquement par un indice ou par la fin de partie.

### Indices

| Nombre d'essais | Indice révélé |
| --- | --- |
| 25 | Genre musical |
| 50 | Année |
| 75 | Première ligne non vide des paroles |
| 100 | Album |

Le bouton **Give up** demande confirmation avant de révéler la chanson.
L'abandon est sauvegardé et le résultat partagé indique **Not solved**.

## Utilisation locale

Depuis le dossier du projet, lancer un serveur HTTP :

```bash
python3 -m http.server 8080
```

Puis ouvrir :

- Jeu : <http://localhost:8080/>
- Éditeur : <http://localhost:8080/admin.html>

Un autre serveur statique, comme MAMP ou Live Server, convient également.
L'ouverture directe de `index.html` en `file://` ne suffit pas : le jeu charge
ses modules JavaScript et ses fichiers JSON via HTTP.

Aucune installation npm n'est nécessaire pour lancer le site.

## Catalogue

Les chansons sont stockées dans [`data/songs.json`](data/songs.json), classées
par titre. Chaque entrée possède un identifiant stable, utilisé dans les liens
partageables et la rotation quotidienne.

```json
{
  "id": "example-track-001",
  "title": "Example Track",
  "artist": "Example Artist",
  "genre": "Pop",
  "year": 2026,
  "album": "Example Album",
  "lyrics": "",
  "links": {
    "Spotify": "",
    "Apple Music": "",
    "Deezer": ""
  }
}
```

| Champ | Utilisation |
| --- | --- |
| `id` | Identifiant unique : lettres, chiffres, tirets ou underscores |
| `title` | Titre à découvrir pour gagner |
| `artist` | Nom de l'artiste, masqué lui aussi |
| `genre` | Indice révélé à 25 essais |
| `year` | Année de sortie de l'album, sous forme de nombre |
| `album` | Nom de l'album |
| `lyrics` | Paroles, avec `\n` pour les retours à la ligne |
| `links` | URL HTTPS des plateformes, facultatives |

Un bouton de plateforme n'apparaît que si son URL est renseignée. Les paroles
vides permettent de préparer une fiche et de jouer en mode titre ; seules les
chansons avec paroles doivent être ajoutées à la rotation quotidienne.

Conserver les identifiants lors des corrections pour préserver les liens
existants. Le mode aléatoire utilise toutes les entrées du catalogue.

### Éditeur

Ouvrir [`admin.html`](admin.html) pour ajouter ou modifier une chanson.

Un **astérisque** dans le sélecteur signale une information manquante, y compris
les paroles ou un lien de plateforme. Le détail apparaît sous le sélecteur et
se met à jour pendant l'édition. Les liens restent facultatifs à l'export.

Le bouton **Export JSON** télécharge `songs.json`. Il faut ensuite remplacer
le fichier dans `data/`, localement ou sur l'hébergement.

L'éditeur ne peut pas écrire sur le serveur et ne modifie pas automatiquement
le daily. La page est exclue de l'indexation via une balise `noindex`.

## Équivalences

[`data/equivalences.json`](data/equivalences.json) contient une liste de groupes
communs aux paroles, aux titres et aux artistes. Il n'y a pas de gestion de
langues ni d'alias propres à une chanson.

```json
[
  ["girl", "girls"],
  ["walking", "walkin"],
  ["color", "colour"],
  ["don't", "dont"]
]
```

Les groupes qui partagent une variante sont fusionnés au chargement.
Majuscules, accents et apostrophes typographiques sont normalisés.

Les contractions sont reconnues comme des propositions complètes, tout en
conservant les apostrophes visibles dans le puzzle. Les fragments restent
jouables séparément. Éviter les groupes trop larges : chaque équivalence
s'applique partout dans la chanson.

## Défi quotidien

[`data/daily.json`](data/daily.json) définit la rotation et les éventuelles
exceptions par date.

```json
{
  "timezone": "Europe/Paris",
  "startDate": "2026-12-03",
  "schedule": {},
  "rotation": ["example-track-001", "example-track-002"]
}
```

Les identifiants de cet exemple sont à remplacer par ceux du catalogue.

La rotation est **mélangée une fois puis enregistrée**. Elle n'est pas tirée au
sort à chaque visite : tous les joueurs reçoivent ainsi la même chanson pour
une date donnée. Le cycle recommence après la dernière entrée.

Une entrée de `schedule` permet de choisir une chanson pour une date précise :

```json
{
  "2026-12-25": "example-track-001"
}
```

Si la date n'est pas renseignée, ou si sa valeur est vide ou `null`, le jeu
utilise la rotation. Une exception ne décale pas le reste du cycle.

Pour renouveler la rotation, mélanger les identifiants des chansons avec
paroles et enregistrer le nouvel ordre dans `rotation`. Les identifiants
référencés doivent tous exister dans `songs.json`.

**Modifier la rotation ou sa date de départ peut changer les anciens défis.**
Pour figer une date, renseigner explicitement sa chanson dans `schedule`.

## Partage et sauvegarde

| Mode | Format du lien |
| --- | --- |
| Daily | `?daily=2026-12-03` |
| Random | `?song=example-track-001` |

Le partage affiche le résultat à copier et propose les options natives du
navigateur lorsqu'elles sont disponibles. Le texte indique le nombre d'essais
et distingue victoire et abandon, sans dévoiler la chanson.

Les liens partagés utilisent le domaine public défini par la balise canonique,
même pendant une prévisualisation locale.

La progression est conservée dans `localStorage`, séparément pour chaque défi.
Elle reste propre au navigateur et à l'origine du site : les parties locales
ne sont pas synchronisées avec celles du site public.

### Réinitialiser les parties

Dans la console du navigateur :

```js
Object.keys(localStorage)
  .filter((key) => key.startsWith("lyricsguessr:"))
  .forEach((key) => localStorage.removeItem(key));

location.reload();
```

Cette commande supprime uniquement les sauvegardes de LyricsGuessr.

## Mise en ligne

Copier ces fichiers et dossiers sur l'hébergement :

```text
index.html
styles.css
favicon.svg
robots.txt
sitemap.xml
assets/
js/
data/
```

Ajouter `admin.html` si l'éditeur doit également être accessible en ligne.

Sur un mutualisé OVH, le site peut être placé directement dans le dossier du
sous-domaine ou dans un sous-dossier de `www/`. Aucun serveur Node.js, PHP,
service permanent ou règle de réécriture n'est nécessaire.

HTTPS permet l'utilisation du presse-papiers et du partage natif. Une copie
manuelle du texte reste possible lorsque ces fonctions ne sont pas disponibles.

En cas de changement de domaine, mettre à jour les URL de `index.html`
(canonique et aperçu social), `robots.txt` et `sitemap.xml`. Le visuel de partage
se trouve dans [`assets/share.png`](assets/share.png).

## Structure

```text
LyricsGuessr/
  index.html                # Interface du jeu
  admin.html                # Éditeur de chansons
  styles.css                # Styles du jeu et de l'éditeur
  favicon.svg
  robots.txt
  sitemap.xml
  assets/
    share.png               # Aperçu social sans spoiler
  data/
    songs.json              # Catalogue et paroles
    equivalences.json       # Variantes acceptées
    daily.json              # Rotation et dates programmées
  js/
    app.js                  # Affichage, interactions, sauvegarde et partage
    game.js                 # Mots, équivalences et règles du jeu
    catalogue.js            # Validation des données
    admin.js                # Édition et export du catalogue
  .editorconfig
  .prettierrc.json
  README.md
```

## Stack et conventions

- HTML sémantique et CSS natif.
- JavaScript vanilla avec modules ES.
- JSON pour les données, `localStorage` pour la progression.
- Google Fonts pour DM Sans, Space Grotesk et DynaPuff, avec polices de secours.
- EditorConfig et Prettier pour conserver un formatage cohérent.

Le code suit les conventions des projets LorraineIpsum, PhilippeMarmotte et
ReelTime : indentation de deux espaces, guillemets doubles, points-virgules,
blocs explicites et sections nommées.

Le CSS est organisé par composant, avec les règles responsive à proximité.
Les déclarations suivent cet ordre : dimensions et espacements, positionnement,
disposition, typographie, apparence, puis interactions.

Le catalogue est public par conception. Le jeu ne possède ni compte utilisateur,
ni serveur de validation des scores, ni dispositif anti-triche.

## Crédits

Concept inspiré de [Pedantle](https://pedantle.certitudes.org/).

Conception et développement : [Thomas Pericoi](https://thomaspericoi.com/).
