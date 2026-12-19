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
  PLATFORMS,
  PLATFORM_LABELS,
  validateSongs,
  prepareGroups,
  validDate,
  validateDaily,
} from "./catalogue.js?v=20261219-expert";

/*____________________________________ CONFIG ____________________________________*/

const HINT_THRESHOLDS = { titleWords: 10, genre: 20, artistType: 30, year: 40, emoji: 50, initial: 60, lastLine: 70, album: 80, firstLine: 90, emojiEasy: 100 };
const HINT_LABELS = {
  titleWords: "Title words in the lyrics",
  genre: "Genre",
  artistType: "Artist type and origin",
  year: "Release year",
  emoji: "Emoji #1",
  initial: "First letter of the title",
  lastLine: "Last line",
  album: "Album name",
  firstLine: "First line",
  emojiEasy: "Emoji #2",
};
const TIMING = { dailyCheck: 30000, highlight: 5000 };

const byId = (id) => document.getElementById(id);

/*____________________________________ HELP DIALOG ____________________________________*/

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
  const [songs, equivalences, daily] = await Promise.all(
    ["songs", "equivalences", "daily"].map(async (name) => {
      const response = await fetch(`data/${name}.json`, { cache: "no-cache" });
      if (!response.ok) {
        throw new Error(name);
      }
      return response.json();
    }),
  );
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

  const key = `lyricsguessr:v2:${randomMode ? "random" : date}:${id}`;
  let entries = [];
  let gaveUp = false;
  let skippedGuesses = 0;
  const guessCount = () => entries.length + skippedGuesses;
  const nextHint = () => Object.values(HINT_THRESHOLDS).find((threshold) => threshold > guessCount());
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
    const checkDay = () => {
      byId("new-daily").hidden = dateInZone(daily.timezone) === date;
    };
    checkDay();
    setInterval(checkDay, TIMING.dailyCheck);
    document.addEventListener("visibilitychange", checkDay);
  }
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
  const decades = [...new Set(randomSongs.map((item) => String(Math.floor(item.year / 10) * 10)))].sort();
  const decadeSelect = byId("random-decade");
  const preferenceKey = "lyricsguessr:random-decade";
  let selectedDecade = "all";
  try {
    selectedDecade = localStorage.getItem(preferenceKey) || "all";
  } catch {
    // Filtering still works when browser storage is unavailable.
  }
  if (params.has("decade")) selectedDecade = params.get("decade");
  if (!decades.includes(selectedDecade)) selectedDecade = "all";
  for (const decade of decades) {
    const option = document.createElement("option");
    option.value = decade;
    option.textContent = `${decade}s`;
    decadeSelect?.append(option);
  }
  if (decadeSelect) decadeSelect.value = selectedDecade;
  const randomFilter = byId("random-filter");
  if (randomFilter) randomFilter.hidden = !randomMode;
  const pool = () => randomSongs.filter((item) => selectedDecade === "all" ||
    Math.floor(item.year / 10) * 10 === Number(selectedDecade));
  const historyKey = () => `lyricsguessr:random-history:${selectedDecade}`;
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
    const query = new URLSearchParams({ song: next.id, decade: selectedDecade });
    location.href = `?${query}`;
  };
  if (decadeSelect) {
    decadeSelect.onchange = () => {
      selectedDecade = decadeSelect.value;
      try {
        localStorage.setItem(preferenceKey, selectedDecade);
      } catch {
        // The URL preserves the choice for the next track.
      }
      openRandomSong();
    };
  }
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
  function render() {
    const state = evaluate(song, entries, groups);
    const isCovered = createCoverage(state.guesses, groups);
    const ended = state.won || gaveUp;
    document.body.dataset.gameState = state.won
      ? "won"
      : gaveUp
        ? "revealed"
        : "playing";
    byId("count").textContent = guessCount();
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
          index === hint.index && guessCount() >= HINT_THRESHOLDS[hint.key],
        );
        div.className = "lyric-line";
        if (lineHint) {
          div.classList.add("hint-revealed");
        }
        div.append(
          mask(
            line,
            ended || lineHint,
            isCovered,
            `Lyrics, line ${index + 1}`,
            ended || guessCount() >= HINT_THRESHOLDS.titleWords,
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
    const titleWordsUnlocked = ended || guessCount() >= HINT_THRESHOLDS.titleWords;
    byId("title-words-hint").hidden = firstLineIndex < 0;
    byId("title-words-hint").classList.toggle("title-word-legend", titleWordsUnlocked);
    byId("title-words-text").textContent = titleWordsUnlocked
      ? "Lighter blanks also appear in the title."
      : `Title words are highlighted in the lyrics at ${HINT_THRESHOLDS.titleWords} guesses.`;
    for (const hint of lineHints) {
      byId(`${hint.id}-hint`).hidden = hint.index < 0;
      byId(`${hint.id}-text`).textContent =
        ended || guessCount() >= HINT_THRESHOLDS[hint.key]
          ? `${hint.label} line revealed.`
          : `The ${hint.label.toLowerCase()} line reveals at ${HINT_THRESHOLDS[hint.key]} guesses.`;
    }
    const initialUnlocked = ended || guessCount() >= HINT_THRESHOLDS.initial;
    byId("initial-hint").hidden = !initialUnlocked;
    byId("initial").textContent = initialUnlocked
      ? Array.from(words(song.title)[0].normalize("NFC"))[0].toLocaleUpperCase("en")
      : "";
    const count = guessCount();
    const upcoming = Object.entries(HINT_THRESHOLDS).find(([, threshold]) => threshold > count);
    const unlockedHints = previousHintCount === null ? [] : Object.entries(HINT_THRESHOLDS)
      .filter(([, threshold]) => threshold > previousHintCount && threshold <= count);
    const hintMessages = unlockedHints.map(([name]) => `${HINT_LABELS[name]} unlocked.`);
    if (!hintMessages.length) {
      if (upcoming) {
        const remaining = upcoming[1] - count;
        hintMessages.push(`${remaining} guess${remaining === 1 ? "" : "es"} before next hint`);
      } else {
        hintMessages.push("All hints unlocked.");
      }
    }
    byId("hint-status").hidden = ended;
    byId("hint-status-text").textContent = hintMessages.join(" ");
    previousHintCount = count;
    for (const [name, threshold] of Object.entries(HINT_THRESHOLDS)) {
      if (name === "firstLine" || name === "lastLine" || name === "titleWords" || name === "initial") {
        continue;
      }
      const unlocked = ended || guessCount() >= threshold;
      byId(name).classList.toggle("hint-unlocked", unlocked);
      byId(name).textContent =
        unlocked
          ? name === "artistType"
            ? `${song.artistType} (${song.countries})`
            : song[name]
          : `Reveals at ${threshold} guesses`;
    }
    byId("guess").disabled = byId("submit").disabled = ended;
    byId("give-up").disabled = ended;
    byId("give-up").hidden = ended;
    byId("skip-hint").hidden = ended;
    byId("skip-hint").disabled = ended || nextHint() === undefined;
    byId("skip-hint").title = nextHint() === undefined
      ? "All hints are unlocked"
      : `Increase your score to ${nextHint()} guesses to unlock the next hint`;
    byId("victory").hidden = !ended;
    if (entries.length) {
      const history = document.createDocumentFragment();
      for (let index = entries.length - 1; index >= 0; index--) {
        const entry = entries[index];
        const li = document.createElement("li");
        const name = document.createElement("span");
        name.textContent = entry.text;
        const label = document.createElement("small");
        label.textContent = `${entry.label} · #${index + 1}`;
        li.append(name, label);
        history.append(li);
      }
      byId("history").replaceChildren(history);
    }
    if (ended) {
      if (nextDaily === undefined) {
        nextDaily = nextDailyTime(daily.timezone);
        document.addEventListener("visibilitychange", updateDailyCountdown);
        updateDailyCountdown();
      }
      byId("victory-heading").textContent = gaveUp
        ? "The song is revealed."
        : "You found the song.";
      byId("result").textContent =
        `${song.title} - ${song.artist}. ${gaveUp ? "Not solved. Gave up after" : "Found in"} ${guessCount()} guess${guessCount() === 1 ? "" : "es"}.`;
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

  const initial = render();
  byId("feedback").textContent = gaveUp
    ? "You gave up on this track. Your result is saved as not solved."
    : initial.won
      ? "Welcome back. You found this track!"
      : storageAvailable
        ? "You still have to find the song title. Good luck!"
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
    byId("feedback").textContent = `Next hint unlocked. Your score is now ${guessCount()} guesses.` +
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
    `LyricsGuessr - ${randomMode ? "Random" : date}\n${gaveUp ? "Not solved - gave up after" : "Found in"} ${guessCount()} guess${guessCount() === 1 ? "" : "es"}.`;
  const shareText = () => `${shareSummary()}\n${shareURL.href}`;
  const sharePanel = document.createElement("div");
  sharePanel.className = "share-panel";
  sharePanel.id = "share-panel";
  sharePanel.hidden = true;
  const shareArea = document.createElement("textarea");
  shareArea.className = "share-output";
  shareArea.readOnly = true;
  shareArea.rows = 5;
  shareArea.spellcheck = false;
  shareArea.setAttribute("aria-label", "Your result, ready to copy");
  const shareActions = document.createElement("div");
  shareActions.className = "share-actions";
  const copy = document.createElement("button");
  copy.type = "button";
  copy.className = "primary";
  copy.textContent = "Copy result";
  const shareStatus = document.createElement("p");
  shareStatus.className = "share-status";
  shareStatus.setAttribute("role", "status");
  copy.onclick = async () => {
    copy.disabled = true;
    shareArea.value = shareText();
    try {
      if (!navigator.clipboard?.writeText) {
        throw Error("Clipboard unavailable");
      }
      await navigator.clipboard.writeText(shareText());
      shareStatus.textContent = "Copied! Paste your result wherever you like.";
    } catch {
      shareArea.focus();
      shareArea.select();
      shareArea.setSelectionRange(0, shareArea.value.length);
      shareStatus.textContent =
        "Copy the selected text using your device's Copy command.";
    } finally {
      copy.disabled = false;
    }
  };
  shareActions.append(copy);
  if (typeof navigator.share === "function") {
    const nativeShare = document.createElement("button");
    nativeShare.type = "button";
    nativeShare.className = "primary";
    nativeShare.textContent = "More sharing options";
    nativeShare.onclick = async () => {
      nativeShare.disabled = true;
      try {
        await navigator.share({
          title: "LyricsGuessr",
          text: shareSummary(),
          url: shareURL.href,
        });
        shareStatus.textContent = "Result sent to your sharing app.";
      } catch (error) {
        shareStatus.textContent =
          error.name === "AbortError"
            ? "Sharing cancelled. You can still copy your result."
            : "Sharing is unavailable here. Use Copy result instead.";
      } finally {
        nativeShare.disabled = false;
      }
    };
    shareActions.append(nativeShare);
  }
  sharePanel.append(shareArea, shareActions, shareStatus);
  byId("share").after(sharePanel);
  byId("share").setAttribute("aria-controls", sharePanel.id);
  byId("share").setAttribute("aria-expanded", "false");
  byId("share").onclick = () => {
    if (!gaveUp && !evaluate(song, entries, groups).won) {
      return;
    }
    shareArea.value = shareText();
    shareStatus.textContent = "";
    sharePanel.hidden = false;
    byId("share").setAttribute("aria-expanded", "true");
    copy.focus({ preventScroll: true });
    sharePanel.scrollIntoView({ block: "nearest" });
  };
}
start().catch((error) => {
  console.error("LyricsGuessr could not load:", error);
  byId("feedback").textContent =
    `This challenge could not be loaded. ${error.message}`;
  byId("load-error").hidden = false;
  byId("lyrics").textContent = "The track is unavailable.";
});
