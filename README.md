# Lyrics Guessr

Can you name a song without hearing a note? Guess one word at a time to
uncover the lyrics, the artist and most importantly, the title. Find every word in the title to win.

**[Play Lyrics Guessr](https://lyrics-guessr.thomaspericoi.com/)**

[![Lyrics Guessr logo between two vinyl records on a yellow background](assets/medias/social-preview.png)](https://lyrics-guessr.thomaspericoi.com/)

## How to play

**Daily** gives everyone the same song. A new challenge starts at midnight
in Paris. **Random** lets you choose a decade and a difficulty level, or
leave both open to explore the whole catalogue (300 songs).

Each guess reveals every matching word. Repeating a word or entering a variation you’ve already uncovered costs nothing.

- Select a blank to see how many characters it hides.
- Select an underlined word in your guess history to find it in the lyrics.
- Press `/` to jump back to the guess field.

A hint unlocks every ten guesses. The first one highlights words in the lyrics
that also appear in the title. Later hints reveal details about the recording,
the first letter of the title and entire lines of lyrics. **Skip to next hint**
advances your guess count to the next milestone, which counts toward your score.

Your browser saves Daily and Random progress separately, even when both modes
pick the same song. When you finish, you can share your score and a link to
the same challenge without revealing the answer.

## Catalogue at a glance

- **300 songs** in the [daily rotation](assets/data/daily.json), with **237 distinct artist credits**.
- **8 decades** of music, from 1954 to 2025.
- **4 difficulty levels** — Easy, Medium, Hard and Expert.
- **993 [word equivalence groups](assets/data/equivalences.json)** covering **3,546 distinct word forms**.

## Run locally

Lyrics Guessr is a static site built with HTML, CSS and vanilla JavaScript.
There are no dependencies to install or build steps to run.

From the project directory, start a local HTTP server so the browser can load
the JavaScript modules and JSON files.

```sh
python3 -m http.server 8080
```

Open the [game](http://localhost:8080/) or the [catalogue editor](http://localhost:8080/admin.html).

## Maintain the game

The editor keeps changes in memory while you switch between **Catalogue** and
**Daily**. A dot marks each section with changes to export. Before closing the
page, export each modified file and replace its counterpart in [`assets/data/`](assets/data/).

### Song catalogue

In **Catalogue**, search by title, artist, year or ID.
Use **Add song** or **Edit**, then **Export songs.json** to download the
updated [catalogue](assets/data/songs.json).

Keep a song’s ID stable. Challenge links, saved progress and the daily
schedule all use it. The **Link** action opens the puzzle for that song.

Random mode draws from songs with lyrics. An asterisk marks entries that
still need information for the daily rotation, including any missing
Spotify, Apple Music or Deezer links.

### Daily rotation

The **Daily** section previews the next five challenges.
Schedule a song for a specific date to override the rotation for that day.
The rest of the sequence stays in place.

To include newly added songs, choose **Shuffle rotation**. This rebuilds
the rotation from all complete songs and can change past challenges.
Today’s song is preserved if it’s still complete.

**Export daily.json** downloads the [schedule](assets/data/daily.json), excluding
incomplete songs from both the rotation and date overrides. When a schedule
uses new song IDs, publish the updated catalogue alongside it.

### Word matching

To make the game a bit easier, an equivalences catalogue was created.

Edit [`assets/data/equivalences.json`](assets/data/equivalences.json) to group word forms
that should reveal one another across lyrics, titles and artist names.

```json
[
  ["girl", "girls"],
  ["color", "colour", "colors", "colours"],
  ["don't", "dont"]
]
```

Matching ignores case and accents and treats straight and curly apostrophes
alike. Overlapping groups merge when the game loads, so a word shared by two
groups connects every variation in both.

## Project structure

```bash
index.html
admin.html
assets/css/styles.css
assets/css/admin.css
assets/fonts/
  bricolage-grotesque/
  dm-sans/
  dynapuff/
favicon.svg
assets/js/
  app.js
  analytics.js
  game.js
  catalogue.js
  progress.js
  random.js
  dom.js
  credits.js
  theme.js
  admin.js
  admin/
    daily.js
    shared.js
  components/
    hints.js
    history.js
    puzzle.js
    record.js
    result.js
  vendor/
    ascii-printer.min.js
assets/data/
  songs.json
  daily.json
  equivalences.json
assets/medias/
  icons.svg
  social-preview.png
```

- [`assets/js/analytics.js`](assets/js/analytics.js) sends Daily and Random events to GoatCounter.
- [`assets/js/app.js`](assets/js/app.js) manages the current challenge and coordinates guesses, hints, saved progress and navigation.
- [`assets/js/game.js`](assets/js/game.js) matches words, evaluates guesses, checks for a win and selects the daily song.
- [`assets/js/catalogue.js`](assets/js/catalogue.js) loads the JSON files, validates songs and schedules, and merges overlapping word groups.
- [`assets/js/progress.js`](assets/js/progress.js) saves and restores Daily and Random games separately in local storage.
- [`assets/js/random.js`](assets/js/random.js) applies decade and difficulty filters and uses play history to choose the next song.
- [`assets/js/components/`](assets/js/components/) handles the masked lyrics, hints, guess history, vinyl animation and result sharing.
- [`assets/js/dom.js`](assets/js/dom.js) provides a shared element lookup function and tracks the browser’s reduced motion preference.
- [`assets/js/theme.js`](assets/js/theme.js) applies the theme before either page renders.
- [`assets/js/admin.js`](assets/js/admin.js) manages the catalogue table and song editor. [`assets/js/admin/`](assets/js/admin/) handles daily scheduling, completeness checks and JSON exports.
- [`assets/js/vendor/`](assets/js/vendor/) contains ASCII Printer, which prints music-themed ASCII art in the browser console.
- [`assets/data/songs.json`](assets/data/songs.json) contains song IDs, recording details, lyrics, difficulty levels, emoji hints and streaming links.
- [`assets/data/daily.json`](assets/data/daily.json) defines the time zone, start date, song rotation and overrides for specific dates.
- [`assets/data/equivalences.json`](assets/data/equivalences.json) groups word forms that a single guess can reveal together.
- [`assets/css/styles.css`](assets/css/styles.css) contains the game styles and shared components.
- [`assets/css/admin.css`](assets/css/admin.css) contains styles specific to the catalogue and daily editors.
- [`assets/fonts/`](assets/fonts/) contains local WOFF2 files for Bricolage Grotesque and DM Sans (variable) and DynaPuff (700, footer signature only), along with their licenses.
- [`assets/medias/`](assets/medias/) contains the SVG icons and social preview image.

## Deployment

Serve the project directory over HTTPS on a static host. The game runs in
the browser, and the catalogue is publicly readable. The editor downloads
JSON files and has no write access to the host.

For a different domain, update the canonical URL and social preview tags in
[`index.html`](index.html), [`robots.txt`](robots.txt) and [`sitemap.xml`](sitemap.xml).
Shared challenge links use the canonical URL. Remove or replace the GoatCounter
script in `index.html` to avoid sending visits to the original site’s analytics.

The current Daily lives at `/`. Shared links always include the challenge
date (`/?daily=YYYY-MM-DD`) so they still open the same puzzle after midnight.
GoatCounter automatically counts page views using the canonical URL (`/`).

GoatCounter events use a `daily-` or `random-` prefix. `started` records the
first valid guess, hint skip or confirmed surrender. `won`, `gave-up` and
`hint-skipped` record those actions as they happen. `shared` records a
successful native share or clipboard copy. Restoring a saved game does
not replay events. Event names and titles contain no guesses or song IDs.

> [!NOTE]
> **Reset local progress**
>
> Open the browser console on Lyrics Guessr and run:
>
> ```js
> Object.keys(localStorage)
>   .filter((key) => key.startsWith("lyricsguessr:"))
>   .forEach((key) => localStorage.removeItem(key));
>
> location.reload();
> ```
>
> This clears Lyrics Guessr's saved progress on the current site and browser,
> then reloads the page. Other localStorage entries are left untouched.

## Credits

Inspired by [Pedantle](https://pedantle.certitudes.org/).

Icons from [IconSVG](https://iconsvg.xyz/).

Web analytics by [GoatCounter](https://www.goatcounter.com/).

Songs and lyrics belong to their respective rights holders.

## License

The source code of Lyrics Guessr is licensed under the [MIT License](LICENSE).

Music, lyrics, artwork, and other third-party content are excluded from this license. See [NOTICE.md](NOTICE.md) for more information.
