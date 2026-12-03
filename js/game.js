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
export function groupFor(word, groups) {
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
export function guessFragments(input, groups) {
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

export function covered(word, guesses, groups) {
  const revealed = new Set(guesses.flatMap((guess) => guessFragments(guess, groups)));
  return guessFragments(word, groups).every((fragment) =>
    groupFor(fragment, groups).some((equivalent) => revealed.has(equivalent)),
  );
}

/*____________________________________ GAME RULES ____________________________________*/

export function evaluate(song, entries, groups) {
  const guesses = entries.map((entry) => entry.text);
  const won = words(song.title).every((word) => covered(word, guesses, groups));
  const artistFound = won || words(song.artist).every((word) => covered(word, guesses, groups));
  return { won, artistFound, guesses };
}

export function submit(song, entries, input, groups) {
  const text = normalize(input);
  if (!/^[\p{L}\p{N}]+(?:'[\p{L}\p{N}]+)*$/u.test(text)) {
    return { error: "Enter one word at a time. No guess counted." };
  }
  const guesses = entries.map((entry) => entry.text);
  if (guessFragments(text, groups).every((fragment) => covered(fragment, guesses, groups))) {
    return { error: "Already guessed — no extra guess counted." };
  }
  const fullTitle = normalize(song.title) === text;
  const hits = words(song.title + "\n" + song.artist + "\n" + song.lyrics).filter(
    (word) => !covered(word, guesses, groups) && covered(word, [text], groups),
  ).length;
  const artistCompleted =
    !evaluate(song, entries, groups).artistFound &&
    words(song.artist).every((word) =>
      covered(word, [...entries.map((entry) => entry.text), text], groups),
    );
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

export function dateInZone(timezone) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  return ["year", "month", "day"]
    .map((type) => parts.find((part) => part.type === type).value)
    .join("-");
}
