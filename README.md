# LyricsGuessr

A music guessing game inspired by [Pedantle](https://pedantle.certitudes.org/).
The lyrics are there. The words are hidden. Find the song, one guess at a time.

Built with HTML, CSS and vanilla JavaScript, with yellow accents and a
JSON catalogue. No framework, database or build step required.

## Play

<https://lyrics-guessr.thomaspericoi.com/>

## Features

- A daily song shared by all players.
- Random tracks with shareable challenge links.
- Hidden lyrics, song titles and artist names.
- Highlighted matches after each guess.
- Progressive hints and an option to reveal the answer.
- Progress saved in the browser.
- Spoiler-free results with copy and native sharing options.
- Music platform links at the end of a game.
- A catalogue editor with JSON export.
- Light and dark themes that follow the browser until a theme is selected.

## How to play

Press `/` to focus the guess field. Enter a word to uncover matching words in the
lyrics, title and artist name. Select an underlined guess to jump to a match,
then choose **Next** to cycle through the lyrics. Press Escape to return.
Find every word in the title to win.

Each new valid submission counts as one guess, even when it misses. Repeated
words and equivalent forms already discovered are free. Common contractions
such as `don't` are accepted in one guess, while punctuation stays visible.

Click a hidden word to see its character count. Newly discovered words are
highlighted briefly, and the **words found** counter tracks lyric words found
through guesses, including repeated occurrences.

### Hints

| Guesses | Hint |
| --- | --- |
| 10 | Exact title words highlighted in the lyrics (no equivalences) |
| 20 | Genre |
| 30 | Artist type and country of origin |
| 40 | Release year |
| 50 | Emoji #1 |
| 60 | First letter of the first word in the title |
| 70 | Last non-empty line of lyrics |
| 80 | Album |
| 90 | First non-empty line of lyrics |
| 100 | Emoji #2 (easier or complementary) |

**Skip to next hint** raises the score to the next hint threshold. Skipped guesses
are saved and included in shared scores, but do not add words to the guess history.

**Give up** reveals the answer after confirmation. The game is saved as not
solved, and shared results reflect that outcome.

## Getting started

Serve the project directory with any static HTTP server. For example:

```bash
python3 -m http.server 8080
```

Then open:

- Game: <http://localhost:8080/>
- Catalogue editor: <http://localhost:8080/admin.html>

The site uses JavaScript modules and fetches JSON files, so it needs HTTP rather
than opening `index.html` directly through `file://`.

## Catalogue

Songs live in [`data/songs.json`](data/songs.json), sorted alphabetically by
title. Each song has a stable ID used by challenge links and the daily rotation.

```json
{
  "id": "example-track-001",
  "title": "Example Track",
  "artist": "Example Artist",
  "artistType": "Female singer",
  "countries": "United States",
  "genre": "Pop",
  "difficulty": "Medium",
  "emoji": "🎭",
  "emojiEasy": "👑",
  "year": 2026,
  "album": "Example Album",
  "lyrics": "",
  "links": {
    "spotify": "",
    "appleMusic": "",
    "deezer": ""
  }
}
```

| Field | Description |
| --- | --- |
| `id` | Unique identifier using letters, numbers, hyphens or underscores |
| `title` | The title players need to uncover |
| `artist` | The artist name, also hidden during play |
| `artistType` | Artist type shown as a hint (e.g. Female singer, Male singer, Band, Duo, DJ) |
| `countries` | Artist’s country of origin; separate multiple countries with commas |
| `emoji` | One subtle emoji hint, revealed at 50 guesses |
| `emojiEasy` | One distinct, more direct emoji hint, revealed at 100 guesses |
| `genre` | Musical genre shown as a hint |
| `difficulty` | `Easy`, `Medium`, `Hard` or `Expert`. Defaults to `Medium` when omitted. |
| `year` | Song release year, stored as a number |
| `album` | Album name |
| `lyrics` | Lyrics with `\n` line breaks |
| `links` | Optional HTTPS links to music platforms |

Platform buttons appear only when their URLs are supplied. Songs with empty
lyrics remain playable as title-only puzzles. The random mode draws from songs with lyrics; the daily rotation is maintained
separately.

The editor generates 12-character hexadecimal IDs for new entries. Keep IDs
unchanged when editing metadata to preserve existing challenge links.

### Rating a song

Rate the puzzle from the perspective of someone who may know the song without
following the artist or genre. Consider the visible punctuation and word lengths
in both the title and artist name, then how quickly common guesses reveal a
recognizable chorus. A long song with a repeated hook can be easier than a
short song with few clues. Check whether the title actually appears in the
lyrics and whether a casual listener could name it without hearing the tune.

- **Easy** — A distinctive pattern or a familiar refrain gives the title away early.
- **Medium** — A few well-chosen words or an artist clue usually make the song recognizable.
- **Hard** — The tune may be famous, but the text gives few clues to the exact title.
- **Expert** — Several barriers coincide, such as a less familiar title, sparse or unusually dense lyrics and little help from the visible pattern.

Treat ratings as provisional until the lyrics have been added.

### Catalogue editor

Open [`admin.html`](admin.html) to add or edit songs. Search by title, artist, year or ID. An asterisk marks entries
with missing information, including lyrics or platform links. Use **Edit**
in the catalogue table to open the form and see which fields are missing.
Use **Link** to open the track's challenge.

**Export JSON** downloads the updated `songs.json`. Replace the file in `data/`
to apply the changes. The editor works locally in the browser; it does not write
to the server or update the daily rotation. Platform links are optional when
exporting.

## Word equivalences

[`data/equivalences.json`](data/equivalences.json) defines groups of accepted
variations shared by lyrics, titles and artist names.

```json
[
  ["girl", "girls"],
  ["walking", "walkin"],
  ["color", "colour"],
  ["don't", "dont"]
]
```

Overlapping groups are merged on load. Matching normalizes case, accents and
curly apostrophes.

Apostrophes remain visible separators in the puzzle. A full contraction reveals
its fragments in one guess: `don't` or `dont` reveals `don` and `t`. Fragments
can also be guessed individually. Space-separated phrases are not accepted.

Equivalences apply throughout the song, so keep groups focused on predictable
variations rather than broad synonyms.

## Daily challenges

[`data/daily.json`](data/daily.json) contains the rotation and optional overrides.
In the admin's **Daily challenge** section, choose a date and track to schedule
an override, or use **Shuffle rotation** to shuffle complete songs. Completeness includes
metadata, lyrics and all three platform links. Exports exclude incomplete songs
from both the rotation and scheduled dates. Shuffling or filtering preserves
today’s track when it is complete.
Export `daily.json` and replace `data/daily.json` to apply the changes.

```json
{
  "timezone": "Europe/Paris",
  "startDate": "2026-12-03",
  "schedule": {},
  "rotation": ["example-track-001", "example-track-002"]
}
```

Replace the example IDs with songs from the catalogue.

The rotation is shuffled once and saved, giving everyone the same track on a
given date. It advances at midnight in the configured time zone and repeats
after the final entry.

Use `schedule` to assign a specific song to a date:

```json
{
  "2026-12-25": "example-track-001"
}
```

Missing dates, empty values and `null` values fall back to the rotation.
Overrides do not shift the rest of the cycle.

To refresh the rotation, shuffle the IDs of songs with lyrics and save the new
order. All referenced IDs must exist in the catalogue. Changing the rotation or
start date can change past challenges; explicit schedule entries keep those
assignments fixed.

## Sharing and saved progress

| Mode | URL format |
| --- | --- |
| Daily | `?daily=2026-12-03` |
| Random | `?song=example-track-001` |

Shared results include the guess count and outcome without revealing the song.
Players can copy the text or use native sharing where supported. Links use the
public URL configured in the page's canonical tag.

Progress is stored in `localStorage`, separately for each challenge. Saves are
specific to the browser and site origin, with no account or cross-device sync.

## Deployment

Upload the following files and directories to a static web host:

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

Include `admin.html` if the catalogue editor should be available on the hosted
site. It is marked `noindex` and provides no server-side write access.

Use HTTPS for clipboard and native sharing support. Manual copying remains
available when those browser features cannot be used.

When deploying to a different domain, update the canonical and social metadata
in `index.html`, along with `robots.txt` and `sitemap.xml`. The social preview
image is [`assets/share-logo.png`](assets/share-logo.png).

## Project structure

```text
LyricsGuessr/
  index.html                # Game interface
  admin.html                # Catalogue editor
  styles.css                # Shared styles
  favicon.svg
  robots.txt
  sitemap.xml
  assets/
    icons.svg               # Shared menu icons
    share-logo.png          # Social preview
    share.png               # Alternate social preview
  data/
    songs.json              # Song catalogue and lyrics
    equivalences.json       # Accepted word variations
    daily.json              # Daily rotation and overrides
  js/
    app.js                  # Rendering, interactions, storage and sharing
    game.js                 # Word matching and game rules
    catalogue.js            # Data validation
    admin.js                # Catalogue editing and export
    theme.js                # Theme preference and toggle
  .editorconfig
  .prettierrc.json
  README.md
```

## Development

The project uses semantic HTML, native CSS and JavaScript ES modules. Google
Fonts supplies DM Sans, Space Grotesk and DynaPuff, with local fallback fonts.

The catalogue is public by design. Scores and progress are handled entirely in
the browser, without server-side validation.

## Credits

Inspired by [Pedantle](https://pedantle.certitudes.org/).

I don't own the rights of anything in this game.

### Random filters

Filter random tracks by decade and difficulty. Unavailable levels are disabled.
Changing decades resets an unavailable level to **All levels**.
Changing the selection starts a matching track. The choice is saved locally and
used for the next random track. Each selection cycles through tracks without
repeats before starting over; this history is stored in the browser. The daily
challenge remains the same for everyone.
