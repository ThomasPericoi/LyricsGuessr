import {
  words,
  createCoverage,
  evaluate,
  submit,
  dailySong,
  dateInZone,
  nextDailyTime,
} from "./game.js";
import {
  DEFAULT_DIFFICULTY,
  DIFFICULTIES,
  PLATFORMS,
  PLATFORM_LABELS,
  validateSongs,
  prepareGroups,
  validDate,
  loadData,
  validateDaily,
} from "./catalogue.js";

/*____________________________________ CONFIG ____________________________________*/

const HINTS = [
  ["titleWords", 10, "Exact title matches in the lyrics"],
  ["genre", 20, "Genre"],
  ["artistType", 30, "Artist type and country of origin"],
  ["year", 40, "Release year"],
  ["emoji", 50, "Emoji #1"],
  ["initial", 60, "First letter of the title"],
  ["lastLine", 70, "Last line of lyrics"],
  ["album", 80, "Album name"],
  ["firstLine", 90, "First line of lyrics"],
  ["emojiEasy", 100, "Emoji #2"],
];
const HINT_THRESHOLDS = Object.fromEntries(HINTS);
const TIMING = { dailyCheck: 30000, highlight: 5000 };

const byId = (id) => document.getElementById(id);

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

let storageAvailable = true;
async function start() {
  const [songs, equivalences, daily] = await Promise.all([
    loadData("songs"),
    loadData("equivalences"),
    loadData("daily"),
  ]);
  validateSongs(songs);
  validateDaily(daily, songs);
  const params = new URLSearchParams(location.search);
  const randomMode = params.has("song");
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
    byId("feedback").textContent = "This daily challenge isn’t available yet.";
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
  const lyricLines = song.lyrics.split(/\r?\n/);
  const lyricWords = words(song.lyrics);
  const firstLineIndex = lyricLines.findIndex((line) => words(line).length > 0);
  const lastLineOffset = [...lyricLines].reverse().findIndex((line) => words(line).length > 0);
  const lastLineIndex = lastLineOffset < 0 ? -1 : lyricLines.length - 1 - lastLineOffset;
  const lineHints = [
    { key: "lastLine", id: "last-line", index: lastLineIndex, label: "Last" },
    { key: "firstLine", id: "first-line", index: firstLineIndex, label: "First" },
  ];
  // Match literal title words, ignoring case only; equivalences do not apply.
  const titleWords = new Set(words(song.title).map((word) => word.normalize("NFC").toLowerCase()));

  /*____________________________________ SAVED PROGRESS ____________________________________*/

  const progressKey = (mode, track) => `lyricsguessr:v2:${mode}:${track}`;
  const key = progressKey(randomMode ? "random" : date, id);
  let entries = [];
  let gaveUp = false;
  let skippedGuesses = 0;
  const guessCount = () => entries.length + skippedGuesses;
  const nextHint = () => HINTS.find(([, threshold]) => threshold > guessCount())?.[1];
  let highlightBefore = null;
  let highlightTimer;
  let previousHintCount = null;
  try {
    const raw = localStorage.getItem(key);
    let saved = [];
    try {
      saved = JSON.parse(raw || "[]");
    } catch {
      localStorage.removeItem(key);
    }
    const savedEntries = Array.isArray(saved) ? saved : saved?.entries;
    if (Number.isInteger(saved?.skippedGuesses) && saved.skippedGuesses >= 0 && saved.skippedGuesses <= 100) {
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
  function saveProgress() {
    try {
      localStorage.setItem(key, JSON.stringify({ entries, gaveUp, skippedGuesses }));
    } catch {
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
    let finished = false;
    if (!randomMode && date === day) {
      finished = gaveUp || evaluate(song, entries, groups).won;
    } else if (track) {
      try {
        const saved = JSON.parse(localStorage.getItem(progressKey(day, track.id)));
        const guesses = Array.isArray(saved) ? saved : saved?.entries;
        finished = saved?.gaveUp || (Array.isArray(guesses) && evaluate(track, guesses, groups).won);
      } catch {
        // Keep the play icon if progress is unavailable.
      }
    }
    const icon = finished ? "check" : "daily";
    dailyLink.querySelector("use").setAttribute("href", `assets/icons.svg#${icon}`);
    dailyLink.setAttribute("aria-label", finished ? "Daily, completed" : "Daily");
  }
  updateDailyLink();
  setInterval(updateDailyLink, TIMING.dailyCheck);
  document.addEventListener("visibilitychange", updateDailyLink);
  window.addEventListener("pageshow", updateDailyLink);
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
  const historyKey = () => `lyricsguessr:random-history:${decade.value}` +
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
    let seen = readHistory();
    let choices = available.filter((item) => item.id !== song.id && !seen.has(item.id));
    if (!choices.length) {
      seen = new Set();
      choices = available.filter((item) => item.id !== song.id);
    }
    const next = choices.length ? choices[Math.floor(Math.random() * choices.length)] : available[0];
    // Record a track on arrival, not before a navigation that may fail.
    saveHistory(seen);
    const query = new URLSearchParams({ song: next.id, decade: decade.value, difficulty: difficulty.value });
    location.href = `?${query}`;
  };
  decade.onchange = difficulty.onchange = () => {
    updateLevels();
    try {
      for (const [name, select] of Object.entries(filters)) {
        localStorage.setItem(`lyricsguessr:random-${name}`, select.value);
      }
    } catch {
      // The URL preserves the choice for the next track.
    }
    openRandomSong();
  };
  byId("random").onclick = openRandomSong;
  byId("random").disabled = randomSongs.length === 0;
  byId("next-random").onclick = openRandomSong;
  byId("next-random").hidden = !pool().some((item) => item.id !== song.id);

  let nextDaily;
  let countdownTimer;
  function updateDailyCountdown() {
    clearTimeout(countdownTimer);
    const minute = 60 * 1000;
    const remaining = nextDaily - Date.now();
    const time = byId("daily-countdown-time");
    if (remaining <= 0) {
      byId("daily-countdown-label").textContent = "A new daily is ready.";
      time.hidden = true;
      byId("daily-countdown-link").hidden = false;
      document.removeEventListener("visibilitychange", updateDailyCountdown);
      return;
    }
    const total = Math.ceil(remaining / minute);
    const hours = Math.floor(total / 60);
    const minutes = total % 60;
    time.dateTime = `PT${hours}H${minutes}M`;
    time.textContent = `${hours} h ${minutes} min`;
    countdownTimer = setTimeout(updateDailyCountdown, remaining % minute || minute);
  }

  /*____________________________________ PUZZLE RENDERING ____________________________________*/

  function mask(text, revealAll, isCovered, context, markTitleWords = false) {
    const fragment = document.createDocumentFragment();
    const tokens = text.split(/([\p{L}\p{N}]+)/gu);
    tokens.forEach((token, index) => {
      if (!token) {
        return;
      }
      if (index % 2 === 0) {
        if (/\S/u.test(token)) {
          const punctuation = document.createElement("span");
          punctuation.className = "punctuation";
          punctuation.textContent = token;
          fragment.append(punctuation);
        } else {
          fragment.append(document.createTextNode(token));
        }
        return;
      }
      const guessed = isCovered(token);
      const visible = revealAll || guessed;
      const span = document.createElement(visible ? "span" : "button");
      span.className = `word ${visible ? "revealed" : "masked"}`;
      const titleMatch = markTitleWords && titleWords.has(token.normalize("NFC").toLowerCase());
      const titleHint = titleMatch ? " Word from the title." : "";
      if (titleMatch) {
        span.classList.add("title-word");
      }
      if (guessed && highlightBefore && !highlightBefore(token)) {
        span.classList.add("newly-revealed");
      }
      const length = Array.from(token.normalize("NFC")).length;
      span.style.width = `calc(${length}ch + 6px)`;
      if (visible) {
        span.textContent = token;
      } else {
        span.type = "button";
        span.dataset.label = `${context}, word ${(index + 1) / 2}.${titleHint} Show character count.`;
        span.setAttribute("aria-label", span.dataset.label);
        span.setAttribute("aria-pressed", "false");
        span.onclick = () => {
          const showing = span.getAttribute("aria-pressed") !== "true";
          document.querySelectorAll(".masked.show-count").forEach((word) => {
            word.classList.remove("show-count");
            word.textContent = "";
            word.setAttribute("aria-pressed", "false");
            word.setAttribute("aria-label", word.dataset.label);
          });
          span.setAttribute("aria-pressed", String(showing));
          span.classList.toggle("show-count", showing);
          span.textContent = showing ? length : "";
          span.setAttribute(
            "aria-label",
            showing
              ? `${context}, ${length} characters.${titleHint} Hide character count.`
              : span.dataset.label,
          );
        };
      }
      fragment.append(span);
    });
    return fragment;
  }
  /*____________________________________ LYRIC MATCHES ____________________________________*/

  const matches = byId("matches");
  let activeGuess;
  let occurrences = [];
  let position = -1;
  function closeMatches(restoreFocus = false) {
    occurrences[position]?.classList.remove("current-match");
    matches.hidden = true;
    if (restoreFocus) activeGuess?.focus();
    activeGuess = null;
    occurrences = [];
    position = -1;
  }
  function nextMatch() {
    occurrences[position]?.classList.remove("current-match");
    position = (position + 1) % occurrences.length;
    const target = occurrences[position];
    target.classList.add("current-match");
    target.scrollIntoView({ block: "center", inline: "center" });
    byId("match-count").textContent = `${activeGuess.textContent} · ${position + 1} / ${occurrences.length}`;
  }
  function showMatches(button, indexes) {
    if (button !== activeGuess) {
      closeMatches();
      const tokens = byId("lyrics").querySelectorAll(".word");
      occurrences = indexes.map((index) => tokens[index]);
      activeGuess = button;
      matches.hidden = false;
      byId("match-next").hidden = occurrences.length === 1;
    }
    nextMatch();
    byId(occurrences.length > 1 ? "match-next" : "match-close").focus({ preventScroll: true });
  }
  byId("match-next").onclick = nextMatch;
  byId("match-close").onclick = () => closeMatches(true);
  document.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.isComposing || document.querySelector("dialog[open]")) return;
    if (event.key === "Escape" && !matches.hidden) closeMatches(true);
    if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey ||
      event.target.closest("input, textarea, select, [contenteditable]") || byId("guess").disabled) return;
    event.preventDefault();
    closeMatches();
    byId("guess").focus();
  });

  const vinyl = byId("vinyl");
  const toggleVinyl = byId("toggle-vinyl");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let spin;
  function updateRecord() {
    spin?.cancel();
    const playing = document.body.dataset.gameState === "won" && !reducedMotion.matches;
    toggleVinyl.hidden = !playing;
    if (playing) {
      spin = vinyl.animate({ transform: ["rotate(0turn)", "rotate(1turn)"] },
        { duration: 3600, iterations: Infinity });
      toggleVinyl.setAttribute("aria-label", "Pause record");
    }
  }
  reducedMotion.addEventListener("change", updateRecord);
  toggleVinyl.onclick = () => {
    const paused = spin.playState === "paused";
    if (paused) spin.play();
    else spin.pause();
    toggleVinyl.setAttribute("aria-label", paused ? "Pause record" : "Play record");
  };

  function render() {
    closeMatches();
    const state = evaluate(song, entries, groups);
    const isCovered = createCoverage(state.guesses, groups);
    const ended = state.won || gaveUp;
    document.body.dataset.gameState = state.won
      ? "won"
      : gaveUp
        ? "revealed"
        : "playing";
    const count = guessCount();
    const unit = count === 1 ? "guess" : "guesses";
    byId("count").textContent = count;
    byId("count-unit").textContent = unit;
    byId("history-heading").hidden = byId("history").hidden = !entries.length;
    byId("history-count").textContent = entries.length;
    byId("title").replaceChildren(
      mask(song.title, ended, isCovered, "Title", true),
    );
    byId("artist").replaceChildren(
      document.createTextNode("By "),
      mask(song.artist, ended || state.artistFound, isCovered, "Artist"),
    );
    const lyrics = byId("lyrics");
    const lyricsScroll = lyrics.scrollLeft;
    const lines = document.createDocumentFragment();
    if (song.lyrics.trim()) {
      lyricLines.forEach((line, index) => {
        const div = document.createElement("div");
        const lineHint = lineHints.some((hint) =>
          index === hint.index && count >= HINT_THRESHOLDS[hint.key],
        );
        div.className = "lyric-line";
        div.append(
          mask(
            line,
            ended || lineHint,
            isCovered,
            `Lyrics, line ${index + 1}`,
            ended || count >= HINT_THRESHOLDS.titleWords,
          ),
        );
        lines.append(div);
      });
    } else {
      const div = document.createElement("div");
      div.className = "empty-lyrics";
      const strong = document.createElement("strong");
      strong.textContent = "The title is your track.";
      const p = document.createElement("p");
      p.textContent =
        "Title-only edition. Lyrics haven't been added to this track yet. Guess the hidden title above.";
      div.append(strong, p);
      lines.append(div);
    }
    lyrics.replaceChildren(lines);
    lyrics.scrollLeft = lyricsScroll;
    const found = lyricWords.filter(isCovered).length;
    byId("progress").textContent = `${found} / ${lyricWords.length} words found`;
    byId("lyric-progress").max = Math.max(lyricWords.length, 1);
    byId("lyric-progress").value = found;
    byId("lyric-progress").hidden = lyricWords.length === 0;
    const titleWordsUnlocked = ended || count >= HINT_THRESHOLDS.titleWords;
    byId("title-words-hint").hidden = ended || firstLineIndex < 0;
    byId("title-words-hint").classList.toggle("title-word-legend", titleWordsUnlocked);
    byId("title-words-text").textContent = titleWordsUnlocked
      ? "Lighter blanks also appear in the title."
      : `Title words are highlighted in the lyrics at ${HINT_THRESHOLDS.titleWords} guesses.`;
    for (const hint of lineHints) {
      byId(`${hint.id}-hint`).hidden = ended || hint.index < 0;
      byId(`${hint.id}-text`).textContent =
        ended || count >= HINT_THRESHOLDS[hint.key]
          ? `${hint.label} line revealed.`
          : `The ${hint.label.toLowerCase()} line reveals at ${HINT_THRESHOLDS[hint.key]} guesses.`;
    }
    const initialUnlocked = ended || count >= HINT_THRESHOLDS.initial;
    byId("initial-hint").hidden = ended || !initialUnlocked;
    byId("initial").textContent = initialUnlocked
      ? Array.from(words(song.title)[0].normalize("NFC"))[0].toLocaleUpperCase("en")
      : "";
    const upcoming = nextHint();
    const newHints = previousHintCount === null ? [] : HINTS.filter(
      ([, threshold]) => threshold > previousHintCount && threshold <= count,
    );
    const remaining = (upcoming ?? count) - count;
    const hintStatus = newHints.length
      ? newHints.map(([, , label]) => `${label} unlocked.`).join(" ")
      : upcoming
        ? `${remaining} guess${remaining === 1 ? "" : "es"} before next hint`
        : "All hints unlocked.";
    byId("hint-status").hidden = ended;
    byId("hint-status-text").textContent = hintStatus;
    if (newHints.length && !ended && !reducedMotion.matches) {
      byId("hint-status-text").animate([
        { backgroundColor: "var(--yellow-wash)", color: "var(--on-yellow)" },
        { backgroundColor: "transparent", color: "var(--muted)" },
      ], { duration: 1200, easing: "ease-in" });
    }
    previousHintCount = count;
    for (const [name, threshold] of HINTS) {
      if (name === "firstLine" || name === "lastLine" || name === "titleWords" || name === "initial") {
        continue;
      }
      const unlocked = ended || count >= threshold;
      byId(name).classList.toggle("hint-unlocked", unlocked);
      byId(name).textContent =
        unlocked
          ? name === "artistType"
            ? `${song.artistType} (${song.countries})`
            : song[name]
          : `At ${threshold} guesses`;
    }
    byId("guess").disabled = byId("submit").disabled = ended;
    byId("give-up").disabled = ended;
    byId("guess-actions").hidden = ended;
    byId("victory-heading").hidden = !ended;
    updateRecord();
    byId("guess-form").hidden = ended;
    byId("feedback").hidden = ended && storageAvailable;
    byId("skip-hint").disabled = ended || upcoming === undefined;
    byId("skip-hint").title = upcoming === undefined
      ? "All hints are unlocked"
      : `Increase your score to ${upcoming} guesses to unlock the next hint`;
    byId("victory").hidden = !ended;
    const historyList = byId("history");
    if (historyList.childElementCount < entries.length) {
      const history = document.createDocumentFragment();
      for (let index = entries.length - 1; index >= historyList.childElementCount; index--) {
        const entry = entries[index];
        const li = document.createElement("li");
        const indexes = [];
        if (entry.hits) {
          const covers = createCoverage([entry.text], groups);
          lyricWords.forEach((word, i) => {
            if (covers(word)) indexes.push(i);
          });
        }
        li.className = entry.hits ? "hit" : "miss";
        const name = document.createElement(indexes.length ? "button" : "span");
        if (indexes.length) {
          name.type = "button";
          name.title = "Find in lyrics";
          name.setAttribute("aria-label", `Find ${entry.text} in lyrics`);
          name.onclick = () => showMatches(name, indexes);
        }
        name.textContent = entry.text;
        const label = document.createElement("small");
        label.textContent = `${entry.label} · #${index + 1}`;
        li.append(name, label);
        history.append(li);
      }
      historyList.prepend(history);
      historyList.scrollTop = 0;
    }
    if (ended) {
      updateDailyLink();
      if (nextDaily === undefined) {
        nextDaily = nextDailyTime(daily.timezone);
        document.addEventListener("visibilitychange", updateDailyCountdown);
        updateDailyCountdown();
      }
      const skipLink = document.querySelector(".skip-link");
      skipLink.href = "#victory-heading";
      skipLink.textContent = "Skip to result";
      byId("victory-heading").textContent = gaveUp ? "Not solved" : "You got it!";
      byId("result-title").textContent = song.title;
      byId("result-artist").textContent = song.artist;
      byId("platforms").replaceChildren();
      for (const name of PLATFORMS) {
        const target = song.links?.[name]?.trim();
        if (!target) {
          continue;
        }
        const link = document.createElement("a");
        link.href = target;
        link.textContent = PLATFORM_LABELS[name];
        link.title = `Listen on ${PLATFORM_LABELS[name]}`;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        byId("platforms").append(link);
      }
      byId("platforms").hidden = !byId("platforms").childElementCount;
    }
    return state;
  }

  /*____________________________________ GUESSES AND GIVE UP ____________________________________*/

  render();
  byId("feedback").textContent = storageAvailable
    ? "Tap a blank to see its length."
    : "Browser storage is unavailable. Progress won't be saved.";
  byId("guess-form").onsubmit = (event) => {
    event.preventDefault();
    if (gaveUp || evaluate(song, entries, groups).won) {
      return;
    }
    const result = submit(song, entries, byId("guess").value, groups);
    if (result.error) {
      byId("feedback").textContent = result.error;
      byId("guess").select();
      return;
    }
    highlightBefore = createCoverage(entries.map((entry) => entry.text), groups);
    entries.push(result.entry);
    saveProgress();
    byId("guess").value = "";
    const state = render();
    clearTimeout(highlightTimer);
    highlightTimer = setTimeout(() => {
      document
        .querySelectorAll(".newly-revealed")
        .forEach((word) => word.classList.remove("newly-revealed"));
      highlightBefore = null;
    }, TIMING.highlight);
    byId("feedback").textContent =
      (state.won
        ? "That's the one. Nicely played!"
        : result.entry.label + ".") +
      (!storageAvailable ? " Progress could not be saved." : "");
    if (state.won) {
      byId("victory-heading").focus();
    } else {
      if (result.entry.hits && !reducedMotion.matches) {
        spin = vinyl.animate({ transform: ["rotate(0turn)", "rotate(0.5turn)"] },
          { duration: 650, easing: "cubic-bezier(.2,.65,.3,1)" });
      }
      byId("guess").focus({ preventScroll: true });
    }
  };
  byId("skip-hint").onclick = () => {
    const threshold = nextHint();
    if (threshold === undefined || gaveUp || evaluate(song, entries, groups).won) {
      return;
    }
    skippedGuesses += threshold - guessCount();
    highlightBefore = null;
    clearTimeout(highlightTimer);
    saveProgress();
    render();
    byId("feedback").textContent = `Score updated to ${guessCount()} guesses.` +
      (!storageAvailable ? " Progress could not be saved." : "");
    byId("guess").focus({ preventScroll: true });
  };
  const giveUpDialog = byId("give-up-dialog");
  byId("give-up").onclick = () => giveUpDialog.showModal();
  byId("cancel-give-up").onclick = () => giveUpDialog.close();
  byId("confirm-give-up").onclick = () => {
    if (gaveUp || evaluate(song, entries, groups).won) {
      giveUpDialog.close();
      return;
    }
    gaveUp = true;
    highlightBefore = null;
    clearTimeout(highlightTimer);
    saveProgress();
    giveUpDialog.close();
    render();
    byId("feedback").textContent =
      "Song revealed. Your result is marked as not solved." +
      (!storageAvailable ? " Progress could not be saved." : "");
    byId("victory-heading").focus();
  };

  /*____________________________________ RESULT SHARING ____________________________________*/

  const shareURL = new URL(
    document.querySelector('link[rel="canonical"]')?.href || "./",
    location.href,
  );
  shareURL.search = new URLSearchParams(
    randomMode ? { song: song.id } : { daily: date },
  );
  const shareSummary = () =>
    `Lyrics Guessr - ${randomMode ? "Random" : date}\n${gaveUp ? "Not solved - gave up after" : "Found in"} ${guessCount()} guess${guessCount() === 1 ? "" : "es"}.`;
  const shareText = () => `${shareSummary()}\n${shareURL.href}`;
  const share = byId("share");
  const shareArea = byId("share-output");
  const shareStatus = byId("share-status");
  share.onclick = async () => {
    if (!gaveUp && !evaluate(song, entries, groups).won) return;
    shareArea.hidden = true;
    shareStatus.textContent = "";
    share.disabled = true;
    try {
      if (navigator.share) {
        try {
          await navigator.share({
            title: "Lyrics Guessr",
            text: shareSummary(),
            url: shareURL.href,
          });
          return;
        } catch (error) {
          if (error.name === "AbortError") return;
        }
      }
      await navigator.clipboard.writeText(shareText());
      shareStatus.textContent = "Result copied to clipboard!";
    } catch {
      shareArea.value = shareText();
      shareArea.hidden = false;
      shareArea.focus();
      shareArea.select();
      shareArea.setSelectionRange(0, shareArea.value.length);
      shareStatus.textContent = "Copy the selected text to share your result.";
    } finally {
      share.disabled = false;
    }
  };
}
start().catch((error) => {
  console.error("Lyrics Guessr could not load:", error);
  byId("feedback").textContent =
    `This challenge could not be loaded. ${error.message}`;
  byId("load-error").hidden = false;
  byId("lyrics").textContent = "The track is unavailable.";
});
