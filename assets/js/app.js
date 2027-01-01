import {
  words,
  createCoverage,
  evaluate,
  submit,
  dailySong,
  dateInZone,
} from "./game.js";
import {
  DEFAULT_DIFFICULTY,
  validateSongs,
  prepareGroups,
  validDate,
  loadData,
  validateDaily,
} from "./catalogue.js";
import {
  loadProgress,
  dailyKey,
  randomKey,
  isFinished,
  saveProgress as persistProgress,
} from "./progress.js";
import { byId, reducedMotion, revealPage } from "./dom.js";
import { setupRandom } from "./random.js";
import { HINTS, createHints } from "./components/hints.js";
import { createHistory } from "./components/history.js";
import { createPuzzle } from "./components/puzzle.js";
import { createRecord } from "./components/record.js";
import { showResult } from "./components/result.js";

globalThis.AsciiPrinter?.printRandom("music");

/*____________________________________ CONFIG ____________________________________*/

const TIMING = { dailyCheck: 30000, highlight: 5000 };

/*____________________________________ HELP DIALOG ____________________________________*/

for (const [, threshold, label] of HINTS) {
  const item = document.createElement("li");
  const count = document.createElement("strong");
  count.textContent = threshold;
  item.append(count, label);
  byId("hint-list").append(item);
}

const dialog = byId("help-dialog");
byId("retry").onclick = () => location.reload();
byId("help").onclick = () => dialog.showModal();
byId("close-help").onclick = byId("play").onclick = () => dialog.close();
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) {
    const r = dialog.getBoundingClientRect();
    if (
      event.clientX < r.left ||
      event.clientX > r.right ||
      event.clientY < r.top ||
      event.clientY > r.bottom
    ) {
      dialog.close();
    }
  }
});

/*____________________________________ GAME BOOT ____________________________________*/

async function start() {
  const [songs, equivalences, daily] = await Promise.all([
    loadData("songs"),
    loadData("equivalences"),
    loadData("daily"),
  ]);
  validateSongs(songs);
  validateDaily(daily, songs);
  const params = new URLSearchParams(location.search);
  const randomMode = params.has("song") && !params.has("daily");
  const today = dateInZone(daily.timezone);
  const dailyURL = () => {
    const url = new URL(location.href);
    url.search = new URLSearchParams({ daily: dateInZone(daily.timezone) });
    url.hash = "";
    return url;
  };
  const dailyLink = byId("daily-link");
  dailyLink.href = dailyURL().href;
  // Refresh the date at click time, including tabs left open across midnight.
  dailyLink.addEventListener("click", () => {
    dailyLink.href = dailyURL().href;
  });
  const date = params.get("daily") || today;
  if (!randomMode && !validDate(date)) {
    throw new Error("Invalid challenge date.");
  }
  if (!randomMode && date > today) {
    byId("load-message").textContent = "This daily challenge isn’t available yet.";
    byId("load-error").hidden = false;
    byId("retry").hidden = true;
    byId("lyrics").textContent = "Come back on the day of the challenge.";
    return;
  }
  const id = randomMode ? params.get("song") : dailySong(daily, date);
  const song = songs.find((item) => item.id === id);
  if (!song) {
    throw new Error("This song could not be found.");
  }
  const groups = prepareGroups(equivalences);
  const lyricWords = words(song.lyrics);

  /*____________________________________ SAVED PROGRESS ____________________________________*/

  const key = randomMode ? randomKey(id) : dailyKey(date, id);
  const savedProgress = loadProgress(key, song, groups);
  let entries = savedProgress.entries;
  let gaveUp = savedProgress.gaveUp;
  let skippedGuesses = savedProgress.skippedGuesses;
  let storageAvailable = savedProgress.storageAvailable;
  const guessCount = () => entries.length + skippedGuesses;
  const nextHint = () => HINTS.find(([, threshold]) => threshold > guessCount())?.[1];
  let highlightTimer;

  function track(action) {
    const mode = randomMode ? "random" : "daily";
    try {
      globalThis.goatcounter?.count?.({
        path: `${mode}-${action}`,
        title: `${randomMode ? "Random" : "Daily"} · ${action.replaceAll("-", " ")}`,
        event: true,
      });
    } catch {
      // Analytics must never interrupt a game.
    }
  }

  function saveProgress() {
    if (!persistProgress(key, { entries, gaveUp, skippedGuesses })) {
      storageAvailable = false;
    }
  }

  /*____________________________________ DAILY AND RANDOM MODES ____________________________________*/

  if (!randomMode) {
    const currentURL = new URL(location.href);
    currentURL.search = new URLSearchParams({ daily: date });
    history.replaceState(null, "", currentURL);
  }

  function updateDailyLink() {
    const day = dateInZone(daily.timezone);
    byId("new-daily").hidden = randomMode || day === date;
    const track = songs.find((item) => item.id === dailySong(daily, day));
    const finished = !randomMode && date === day
      ? gaveUp || evaluate(song, entries, groups).won
      : track && isFinished(dailyKey(day, track.id), track, groups);
    const icon = finished ? "check" : "daily";
    dailyLink.querySelector("use").setAttribute("href", `assets/medias/icons.svg#${icon}`);
    dailyLink.setAttribute("aria-label", finished ? "Daily, completed" : "Daily");
  }
  updateDailyLink();
  setInterval(updateDailyLink, TIMING.dailyCheck);
  document.addEventListener("visibilitychange", updateDailyLink);
  window.addEventListener("pageshow", (event) => {
    // A previous random round may have ended while this page was cached.
    if (event.persisted && randomMode) location.reload();
    else updateDailyLink();
  });
  window.addEventListener("storage", updateDailyLink);
  byId("daily-link").classList.toggle("active", !randomMode);
  byId("random").classList.toggle("active", randomMode);
  if (!randomMode) {
    byId("daily-link").setAttribute("aria-current", "page");
  }
  byId("random").setAttribute("aria-pressed", String(randomMode));
  const edition = randomMode
    ? `Random track / ${song.id}`
    : `Daily track / ${date}`;
  byId("edition").textContent = `${edition} / ${song.difficulty ?? DEFAULT_DIFFICULTY}`;
  setupRandom({ songs, song, groups, params, randomMode });

  /*____________________________________ PUZZLE RENDERING ____________________________________*/

  const renderPuzzle = createPuzzle(song, lyricWords);
  const renderHistory = createHistory(lyricWords, groups);
  const renderHints = createHints(song);
  const renderRecord = createRecord();

  const counter = byId("count");
  let counterPop;

  function renderCount(count, entry) {
    counter.textContent = count;
    byId("count-unit").textContent = count <= 1 ? "guess" : "guesses";
    counterPop?.cancel();
    if (!entry || reducedMotion.matches) return;

    const angle = (entries.length % 2 ? -1 : 1) * (5 + Math.random() * 5);
    counterPop = counter.animate([
      { transform: "none" },
      { transform: `scale(1.18) rotate(${angle}deg)`, offset: 0.32 },
      { transform: `scale(0.97) rotate(${-angle / 4}deg)`, offset: 0.72 },
      { transform: "none" },
    ], { duration: 300, easing: "ease-out" });
  }

  function render(entry) {
    const state = evaluate(song, entries, groups);
    const ended = state.won || gaveUp;
    document.body.dataset.gameState = state.won
      ? "won"
      : gaveUp
        ? "revealed"
        : "playing";
    const count = guessCount();
    renderCount(count, entry);
    const upcoming = nextHint();
    const hintUnlocked = HINTS.some(([, threshold]) => threshold === count);

    // A miss only changes the puzzle if it unlocks a hint.
    if (!entry || entry.hits || ended || hintUnlocked) {
      renderPuzzle({
        artistFound: state.artistFound,
        ended,
        count,
        isCovered: createCoverage(state.guesses, groups),
        highlightBefore: entry?.hits ? createCoverage(state.guesses.slice(0, -1), groups) : null,
      });
      clearTimeout(highlightTimer);
      if (entry?.hits) {
        highlightTimer = setTimeout(() => {
          document.querySelectorAll(".newly-revealed").forEach((word) => word.classList.remove("newly-revealed"));
        }, TIMING.highlight);
      }
    }
    renderHints(count, ended, upcoming);
    renderHistory(entries);
    renderRecord({ entry, hintUnlocked });

    byId("guess").disabled = byId("submit").disabled = ended;
    byId("give-up").disabled = ended;
    byId("guess-actions").hidden = ended;
    byId("victory-heading").hidden = !ended;
    byId("guess-form").hidden = ended;
    byId("storage-warning").hidden = storageAvailable;
    byId("skip-hint").disabled = ended || upcoming === undefined;
    byId("skip-hint").title = upcoming === undefined
      ? "All hints are unlocked"
      : `Increase your score to ${upcoming} guesses to unlock the next hint`;
    byId("victory").hidden = !ended;
    if (ended) {
      updateDailyLink();
      showResult({ song, timezone: daily.timezone, gaveUp, count, randomMode, date, onShare: () => track("shared") });
    }
    return state;
  }

  /*____________________________________ GUESSES AND GIVE UP ____________________________________*/

  const feedback = byId("feedback");
  const guess = byId("guess");
  guess.oninput = () => {
    feedback.textContent = "";
  };

  render();
  byId("guess-form").onsubmit = (event) => {
    event.preventDefault();
    if (gaveUp || evaluate(song, entries, groups).won) {
      return;
    }
    const result = submit(song, entries, guess.value, groups);
    feedback.textContent = result.error || "";
    if (result.error) {
      guess.focus({ preventScroll: true });
      guess.select();
      return;
    }
    if (!guessCount()) track("started");
    entries.push(result.entry);
    saveProgress();
    guess.value = "";
    const state = render(result.entry);
    if (state.won) {
      track("won");
      byId("victory-heading").focus();
    } else {
      guess.focus({ preventScroll: true });
    }
  };
  byId("skip-hint").onclick = () => {
    const threshold = nextHint();
    if (threshold === undefined || gaveUp || evaluate(song, entries, groups).won) {
      return;
    }
    if (!guessCount()) track("started");
    skippedGuesses += threshold - guessCount();
    track("hint-skipped");
    saveProgress();
    render();
    feedback.textContent = "";
    guess.focus({ preventScroll: true });
  };
  const giveUpDialog = byId("give-up-dialog");
  byId("give-up").onclick = () => giveUpDialog.showModal();
  byId("close-give-up").onclick = byId("cancel-give-up").onclick = () => giveUpDialog.close();
  byId("confirm-give-up").onclick = () => {
    if (gaveUp || evaluate(song, entries, groups).won) {
      giveUpDialog.close();
      return;
    }
    if (!guessCount()) track("started");
    gaveUp = true;
    track("gave-up");
    saveProgress();
    giveUpDialog.close();
    render();
    byId("victory-heading").focus();
  };
}

start().catch((error) => {
  console.error("Lyrics Guessr could not load:", error);
  byId("load-message").textContent =
    `This challenge could not be loaded. ${error.message}`;
  byId("load-error").hidden = false;
  byId("lyrics").textContent = "The track is unavailable.";
}).finally(revealPage);
