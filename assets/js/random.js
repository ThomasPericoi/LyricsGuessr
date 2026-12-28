import { DEFAULT_DIFFICULTY, DIFFICULTIES } from "./catalogue.js";
import { byId } from "./dom.js";
import { words } from "./game.js";
import { historyPrefix, isFinished, randomKey, resetRandomProgress } from "./progress.js";

export function setupRandom({ songs, song, groups, params, randomMode }) {
  const randomSongs = songs.filter((item) => words(item.lyrics).length > 0);
  const decadeOf = (item) => String(Math.floor(item.year / 10) * 10);
  const levelOf = (item) => item.difficulty ?? DEFAULT_DIFFICULTY;
  const decade = byId("random-decade");
  const difficulty = byId("random-difficulty");
  const filters = { decade, difficulty };
  for (const value of [...new Set(randomSongs.map(decadeOf))].sort()) {
    decade.add(new Option(`${value}s`, value));
  }
  for (const level of DIFFICULTIES) difficulty.add(new Option(level, level));
  for (const [name, select] of Object.entries(filters)) {
    let value = params.get(name);
    try {
      value ??= localStorage.getItem(`lyricsguessr:random-${name}`);
    } catch {
      // The URL also carries the active filters.
    }
    select.value = value || "all";
    if (!select.value) select.value = "all";
  }
  byId("random-filter").hidden = !randomMode;
  const inDecade = (item) => decade.value === "all" || decadeOf(item) === decade.value;
  const pool = () => randomSongs.filter((item) => inDecade(item) &&
    (difficulty.value === "all" || levelOf(item) === difficulty.value));
  function updateLevels() {
    const levels = new Set(randomSongs.filter(inDecade).map(levelOf));
    for (const option of difficulty.options) {
      option.disabled = option.value !== "all" && !levels.has(option.value);
      if (option.disabled && option.selected) difficulty.value = "all";
    }
  }
  updateLevels();
  const historyKey = () => `${historyPrefix}${decade.value}` +
    (difficulty.value === "all" ? "" : `:${difficulty.value}`);
  const readHistory = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(historyKey()) || "[]");
      const availableIds = new Set(pool().map((item) => item.id));
      return new Set(Array.isArray(saved) ? saved.filter((id) => availableIds.has(id)) : []);
    } catch {
      return new Set();
    }
  };
  const saveHistory = (seen) => {
    try {
      localStorage.setItem(historyKey(), JSON.stringify([...seen]));
    } catch {
      // A random track remains available without persistent history.
    }
  };
  if (randomMode && pool().some((item) => item.id === song.id)) {
    const seen = readHistory();
    seen.add(song.id);
    saveHistory(seen);
  }
  const openRandomSong = () => {
    const available = pool();
    if (!available.length) return;
    const unfinished = (track) => !isFinished(randomKey(track.id), track, groups);
    let remaining = available.filter(unfinished);
    if (!remaining.length) {
      if (randomSongs.some(unfinished)) {
        const notice = byId("random-exhausted");
        notice.hidden = false;
        notice.focus();
        return;
      }
      resetRandomProgress();
      remaining = available;
    }

    const others = remaining.filter((item) => item.id !== song.id);
    const candidates = others.length ? others : remaining;
    const seen = readHistory();
    const unseen = candidates.filter((item) => !seen.has(item.id));
    if (!unseen.length) saveHistory(new Set());
    const choices = unseen.length ? unseen : candidates;
    const next = choices[Math.floor(Math.random() * choices.length)];
    const query = new URLSearchParams({ song: next.id, decade: decade.value, difficulty: difficulty.value });
    location.href = `?${query}`;
  };
  function applyFilters() {
    updateLevels();
    try {
      for (const [name, select] of Object.entries(filters)) {
        localStorage.setItem(`lyricsguessr:random-${name}`, select.value);
      }
    } catch {
      // The URL preserves the choice for the next track.
    }
    openRandomSong();
  }
  decade.onchange = difficulty.onchange = applyFilters;
  byId("clear-random-filters").onclick = () => {
    decade.value = difficulty.value = "all";
    applyFilters();
  };
  byId("reset-random").onclick = () => byId("reset-random-dialog").showModal();
  byId("confirm-reset-random").onclick = () => {
    resetRandomProgress();
    openRandomSong();
  };
  byId("random").onclick = openRandomSong;
  byId("random").disabled = randomSongs.length === 0;
  byId("next-random").onclick = openRandomSong;
  byId("next-random").hidden = !randomSongs.length;
}
