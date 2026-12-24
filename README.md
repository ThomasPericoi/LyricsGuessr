# Lyrics Guessr

Can you name a song without hearing a note? Guess one word at a time to
uncover the lyrics, the artist and most importantly, the title. Find every word in the title to win.

**[Play Lyrics Guessr](https://lyrics-guessr.thomaspericoi.com/)**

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

Progress is saved in your browser. When you finish, you can share your score
and a link to the same challenge without revealing the answer.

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

## Deployment

Serve the project directory over HTTPS on a static host. The game runs in
the browser, and the catalogue is publicly readable. The editor downloads
JSON files and has no write access to the host.

For a different domain, update the canonical URL and social preview tags in
[`index.html`](index.html), [`robots.txt`](robots.txt) and [`sitemap.xml`](sitemap.xml).
Shared challenge links use the canonical URL. Remove or replace the GoatCounter
script in `index.html` to avoid sending visits to the original site’s analytics.

## Credits

Inspired by [Pedantle](https://pedantle.certitudes.org/).

Songs and lyrics belong to their respective rights holders.

## License

The source code of Lyrics Guessr is licensed under the [MIT License](LICENSE).

Music, lyrics, artwork, and other third-party content are excluded from this license. See [NOTICE.md](NOTICE.md) for more information.
