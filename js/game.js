/*____________________________________ WORD NORMALIZATION ____________________________________*/

export const normalize = (value) =>
  value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u2018\u2019]/g, "'")
    .toLowerCase()
    .trim()
    .replace(/^'+|'+$/g, "")
    .replace(/\s+/g, " ");
export const words = (text) => text.match(/[\p{L}\p{N}]+/gu) || [];

/*____________________________________ WORD EQUIVALENCES ____________________________________*/

// Prepared groups are immutable during a game; cache lookups for long lyrics.
const equivalenceIndexes = new WeakMap();
const fragmentCaches = new WeakMap();
function groupFor(word, groups) {
  let index = equivalenceIndexes.get(groups);
  if (!index) {
    index = new Map();
    groups.forEach((group) => {
      const forms = group.map(normalize);
      forms.forEach((form) => index.set(form, forms));
    });
    equivalenceIndexes.set(groups, index);
  }
  const key = normalize(word);
  return index.get(key) || [key];
}
// A submitted contraction is one guess, but reveals each visible fragment.
function guessFragments(input, groups) {
  let cache = fragmentCaches.get(groups);
  if (!cache) {
    cache = new Map();
    fragmentCaches.set(groups, cache);
  }
  const key = normalize(input);
  if (!cache.has(key)) {
    const forms = groupFor(key, groups);
    const contractions = forms.filter((form) => form.includes("'"));
    cache.set(key, [
      ...new Set(
        (contractions.length ? contractions : forms).flatMap((form) => words(form).map(normalize)),
      ),
    ]);
  }
  return cache.get(key);
}

export function createCoverage(guesses, groups) {
  const revealed = new Set(guesses.flatMap((guess) => guessFragments(guess, groups)));
  return (word) => guessFragments(word, groups).every((fragment) =>
    groupFor(fragment, groups).some((equivalent) => revealed.has(equivalent)),
  );
}

/*____________________________________ GAME RULES ____________________________________*/

export function evaluate(song, entries, groups) {
  const guesses = entries.map((entry) => entry.text);
  const isCovered = createCoverage(guesses, groups);
  const won = words(song.title).every(isCovered);
  const artistFound = won || words(song.artist).every(isCovered);
  return { won, artistFound, guesses };
}

export function submit(song, entries, input, groups) {
  const text = normalize(input);
  if (!/^[\p{L}\p{N}]+(?:'[\p{L}\p{N}]+)*$/u.test(text)) {
    return { error: "Enter one word at a time. No guess counted." };
  }
  const guesses = entries.map((entry) => entry.text);
  const wasCovered = createCoverage(guesses, groups);
  if (guessFragments(text, groups).every(wasCovered)) {
    return { error: "Already guessed - no extra guess counted." };
  }
  const fullTitle = normalize(song.title) === text;
  const matchesGuess = createCoverage([text], groups);
  const hits = words(song.title + "\n" + song.artist + "\n" + song.lyrics).filter(
    (word) => !wasCovered(word) && matchesGuess(word),
  ).length;
  const artistWords = words(song.artist);
  const artistCompleted =
    !words(song.title).every(wasCovered) &&
    !artistWords.every(wasCovered) &&
    artistWords.every(createCoverage([...guesses, text], groups));
  const label = fullTitle
    ? "Title found"
    : artistCompleted
      ? "Artist found"
      : hits
        ? `${hits} match${hits === 1 ? "" : "es"}`
        : "No matches";
  return { entry: { text, label, hits } };
}

/*____________________________________ DAILY ROTATION ____________________________________*/

export function dailySong(config, date) {
  if (config.schedule?.[date]) {
    return config.schedule[date];
  }
  const days = Math.floor(
    (Date.parse(date + "T00:00:00Z") - Date.parse(config.startDate + "T00:00:00Z")) / 86400000,
  );
  return config.rotation[
    ((days % config.rotation.length) + config.rotation.length) % config.rotation.length
  ];
}

function dateFormatter(timezone) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

function formattedDate(formatter, timestamp) {
  const parts = formatter.formatToParts(timestamp);
  return ["year", "month", "day"]
    .map((type) => parts.find((part) => part.type === type).value)
    .join("-");
}

export function dateInZone(timezone) {
  return formattedDate(dateFormatter(timezone), Date.now());
}

export function nextDailyTime(timezone, now = Date.now()) {
  const formatter = dateFormatter(timezone);
  const today = formattedDate(formatter, now);
  let low = now;
  let high = now + 48 * 60 * 60 * 1000;
  // Find the local date change in UTC, including days shortened or extended by DST.
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    if (formattedDate(formatter, middle) === today) {
      low = middle;
    } else {
      high = middle;
    }
  }
  return high;
}
