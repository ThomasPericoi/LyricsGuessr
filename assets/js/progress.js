import { evaluate, submit } from "./game.js";
export const progressKey = (mode, track) => `lyricsguessr:v2:${mode}:${track}`;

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
