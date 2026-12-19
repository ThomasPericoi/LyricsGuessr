import { normalize, words } from "./game.js";

/*____________________________________ SHARED CATALOGUE FIELDS ____________________________________*/

export const PLATFORM_LABELS = { spotify: "Spotify", appleMusic: "Apple Music", deezer: "Deezer" };
export const PLATFORMS = Object.keys(PLATFORM_LABELS);
export const DIFFICULTIES = ["Easy", "Medium", "Hard", "Expert"];
export const DEFAULT_DIFFICULTY = "Medium";
export const SONG_TEXT_FIELDS = [
  "title", "artist", "artistType", "countries", "album", "genre", "emoji", "emojiEasy", "lyrics",
];
export const validSongId = (id) => typeof id === "string" && /^[a-zA-Z0-9_-]+$/.test(id);
export const validYear = (year) => Number.isInteger(year) && year >= 1 && year <= 9999;
export const compareTitles = (a, b) =>
  a.title.localeCompare(b.title, "en", { sensitivity: "base" });

/*____________________________________ SONG VALIDATION ____________________________________*/

// Fail clearly on malformed manually edited data instead of starting a broken game.
export function validateSongs(songs) {
  if (!Array.isArray(songs) || !songs.length) {
    throw Error("The song catalogue is empty.");
  }
  const ids = new Set();
  for (const song of songs) {
    if (
      !song ||
      !validSongId(song.id) ||
      ids.has(song.id)
    ) {
      throw Error("Song IDs must be unique and URL-safe.");
    }
    ids.add(song.id);
    for (const field of SONG_TEXT_FIELDS) {
      if (typeof song[field] !== "string") {
        throw Error(`Invalid song ${field}.`);
      }
    }
    if (
      !words(song.title).length ||
      !words(song.artist).length ||
      SONG_TEXT_FIELDS.some((field) => field !== "lyrics" && !song[field].trim()) ||
      !validYear(song.year)
    ) {
      throw Error("A song has incomplete metadata.");
    }
    if (song.difficulty !== undefined && !DIFFICULTIES.includes(song.difficulty)) {
      throw Error(`Invalid difficulty for ${song.title}. Choose from ${DIFFICULTIES.join(", ")}.`);
    }
    if (song.links != null && (typeof song.links !== "object" || Array.isArray(song.links))) {
      throw Error("Invalid platform links.");
    }
    for (const link of Object.values(song.links || {})) {
      if (link === "" || link == null) {
        continue;
      }
      try {
        if (typeof link !== "string" || new URL(link).protocol !== "https:") {
          throw Error();
        }
      } catch {
        throw Error("Platform links must be valid HTTPS URLs.");
      }
    }
  }
  return songs;
}

/*____________________________________ EQUIVALENCE GROUPS ____________________________________*/

export function prepareGroups(groups) {
  if (!Array.isArray(groups)) {
    throw Error("Invalid word equivalences.");
  }
  const merged = [];
  for (const group of groups) {
    if (!Array.isArray(group) || group.length < 2) {
      throw Error("Each equivalence group needs at least two words.");
    }
    const invalid = group.findIndex(
      (word) =>
        typeof word !== "string" || !/^[\p{L}\p{N}]+(?:'[\p{L}\p{N}]+)*$/u.test(normalize(word)),
    );
    if (invalid !== -1) {
      throw Error(
        `Invalid equivalence: ${String(group[invalid])}. Use one word or contraction, without spaces.`,
      );
    }
    const combined = new Set(group.map(normalize));
    // Overlapping groups behave as one group, consistently in both directions.
    for (let index = merged.length - 1; index >= 0; index--) {
      if (merged[index].some((word) => combined.has(word))) {
        merged[index].forEach((word) => combined.add(word));
        merged.splice(index, 1);
      }
    }
    merged.push([...combined]);
  }
  return merged;
}

/*____________________________________ DAILY VALIDATION ____________________________________*/

export function validDate(date) {
  return (
    typeof date === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    Number.isFinite(Date.parse(date)) &&
    new Date(date).toISOString().slice(0, 10) === date
  );
}

export function validateDaily(daily, songs) {
  if (
    !daily ||
    !validDate(daily.startDate) ||
    typeof daily.timezone !== "string" ||
    !daily.timezone.trim() ||
    !Array.isArray(daily.rotation) ||
    !daily.rotation.length ||
    (daily.schedule != null &&
      (typeof daily.schedule !== "object" || Array.isArray(daily.schedule)))
  ) {
    throw Error("Invalid daily schedule.");
  }
  new Intl.DateTimeFormat("en", { timeZone: daily.timezone }).format();
  const songIds = new Set(songs.map((song) => song.id));
  if (
    Object.keys(daily.schedule || {}).some((date) => !validDate(date)) ||
    [
      ...daily.rotation,
      ...Object.values(daily.schedule || {}).filter((id) => id !== "" && id != null),
    ].some((id) => !songIds.has(id))
  ) {
    throw Error("The daily schedule references an invalid date or song.");
  }
}
