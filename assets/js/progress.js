import { evaluate, submit } from "./game.js";
const randomPrefix = "lyricsguessr:v2:random:";
export const randomKey = (id) => randomPrefix + id;
export const dailyKey = (date, id) => `lyricsguessr:v2:${date}:${id}`;
export const historyPrefix = "lyricsguessr:random-history:";

// Read old array saves as well as current saves without replaying every guess.
export function isFinished(key, song, groups) {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    const entries = Array.isArray(saved) ? saved : saved?.entries;
    return saved?.gaveUp === true || (Array.isArray(entries) && evaluate(song, entries, groups).won);
  } catch {
    return false;
  }
}

// Clear Random games and draw history while keeping filters and Daily saves.
export function resetRandomProgress() {
  const keys = Object.keys(localStorage);
  for (const key of keys) {
    if (key.startsWith(randomPrefix) || key.startsWith(historyPrefix)) {
      localStorage.removeItem(key);
    }
  }
}

/*____________________________________ RESTORE PROGRESS ____________________________________*/

export function loadProgress(key, song, groups) {
  let entries = [];
  let gaveUp = false;
  let skippedGuesses = 0;
  let storageAvailable = true;

  try {
    const raw = localStorage.getItem(key);
    let saved = [];
    try {
      saved = JSON.parse(raw || "[]");
    } catch {
      localStorage.removeItem(key);
    }
    const savedEntries = Array.isArray(saved) ? saved : saved?.entries;
    if (
      Number.isInteger(saved?.skippedGuesses) &&
      saved.skippedGuesses >= 0 &&
      saved.skippedGuesses <= 100
    ) {
      skippedGuesses = saved.skippedGuesses;
    }
    gaveUp = !Array.isArray(saved) && saved?.gaveUp === true;
    if (Array.isArray(savedEntries)) {
      for (const entry of savedEntries) {
        if (
          !entry ||
          typeof entry.text !== "string" ||
          evaluate(song, entries, groups).won
        ) {
          continue;
        }
        const result = submit(song, entries, entry.text, groups);
        if (result.entry) {
          entries.push(result.entry);
        }
      }
    }
  } catch {
    storageAvailable = false;
  }
  if (evaluate(song, entries, groups).won) {
    gaveUp = false;
  }

  return { entries, gaveUp, skippedGuesses, storageAvailable };
}

/*____________________________________ SAVE PROGRESS ____________________________________*/

export function saveProgress(key, progress) {
  try {
    localStorage.setItem(key, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}
