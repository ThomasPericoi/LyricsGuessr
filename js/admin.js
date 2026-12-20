import { validateSongs, validateDaily, validDate, PLATFORMS, PLATFORM_LABELS, SONG_TEXT_FIELDS, validSongId, validYear, compareTitles, DIFFICULTIES, DEFAULT_DIFFICULTY } from "./catalogue.js?v=1.0.0";
import { normalize, dailySong, dateInZone, nextDailyTime } from "./game.js";

/*____________________________________ EDITOR STATE ____________________________________*/

const byId = (id) => document.getElementById(id);
let catalogue = [];
let current = null;
const editButtons = new Map();
const songEditor = byId("song-editor");
const sections = [...document.querySelectorAll("#editor-navigation a")];

function showSection() {
  const daily = ["#daily", "#daily-editor-title"].includes(location.hash);
  for (const link of sections) {
    const active = link.hash === (daily ? "#daily" : "#catalogue");
    byId(link.getAttribute("aria-controls")).hidden = !active;
    link.classList.toggle("active", active);
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  document.title = `${daily ? "Daily" : "Catalogue"} · Lyrics Guessr Admin`;
}

function markPending(section, pending) {
  const link = sections.find((item) => item.hash === `#${section}`);
  if (pending === link.classList.contains("pending")) return;
  link.classList.toggle("pending", pending);
  if (pending) {
    link.title = "Changes to export";
    link.setAttribute("aria-label", `${link.textContent.trim()}, changes to export`);
  } else {
    link.removeAttribute("title");
    link.removeAttribute("aria-label");
  }
}

window.addEventListener("hashchange", showSection);
showSection();

let refreshDailyCatalogue = () => {};
byId("add").disabled = byId("export").disabled = true;
window.addEventListener("beforeunload", (event) => {
  if (sections.some((link) => link.classList.contains("pending"))) {
    event.preventDefault();
    event.returnValue = "";
  }
});

/*____________________________________ FORM FIELDS ____________________________________*/

const artistTypes = [
  "Female singer",
  "Male singer",
  "Band",
  "Duo",
  "Group",
  "DJ",
  "Singer",
  "Rapper",
  "Producer",
  "Virtual artist",
  "Collective"
];

const musicFields = [
  "title", "artist", "artistType", "countries", "genre", "year", "album", ...PLATFORMS,
];
const gameFields = ["id", "difficulty", "emoji", "emojiEasy"];
const fields = [...musicFields, ...gameFields];
const songKeyOrder = [
  ...musicFields.filter((name) => !PLATFORMS.includes(name)),
  "links", "lyrics", ...gameFields,
];

function orderedSong(song) {
  return Object.fromEntries([...new Set([...songKeyOrder, ...Object.keys(song)])]
    .filter((key) => Object.hasOwn(song, key))
    .map((key) => [key, song[key]]));
}

for (const name of fields) {
  const wrap = document.createElement("div");
  const label = document.createElement("label");
  label.htmlFor = `field-${name}`;
  label.textContent =
    {
      id: "Song ID",
      title: "Title",
      artist: "Artist",
      artistType: "Artist type",
      countries: "Artist country of origin",
      genre: "Genre",
      difficulty: "Difficulty",
      emoji: "Emoji #1 · Subtle hint (50 guesses)",
      emojiEasy: "Emoji #2 · Strong hint (100 guesses)",
      year: "Release year",
      album: "Album",
    }[name] || `${PLATFORM_LABELS[name]} link`;
  const choices = { artistType: artistTypes, difficulty: DIFFICULTIES }[name];
  const input = document.createElement(choices ? "select" : "input");
  if (name === "artistType") {
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "Select an artist type…";
    input.append(placeholder);
  }
  if (choices) {
    for (const type of choices) {
      const option = document.createElement("option");
      option.value = type;
      option.textContent = type;
      input.append(option);
    }
  }
  input.id = label.htmlFor;
  input.disabled = true;
  if (name === "year") {
    input.type = "number";
    input.min = "1";
    input.max = "9999";
    input.step = "1";
  } else if (PLATFORMS.includes(name)) {
    input.type = "url";
  }
  wrap.append(label, input);
  byId(gameFields.includes(name) ? "game-fields" : "fields").append(wrap);
  if (choices) {
    input.onchange = saveSong;
  } else {
    input.oninput = saveSong;
  }
}

/*____________________________________ COMPLETENESS AND DISPLAY ____________________________________*/

// Flags, keycaps and joined emoji can contain several Unicode code points.
const singleEmoji = /^(?:\p{Regional_Indicator}{2}|[0-9#*]\uFE0F?\u20E3|\p{Extended_Pictographic}\uFE0F?\p{Emoji_Modifier}?(?:\u200D\p{Extended_Pictographic}\uFE0F?\p{Emoji_Modifier}?)*)(?![\s\S])/u;

function emojiError(song) {
  if (!singleEmoji.test(song.emoji)) return "Use one emoji for hint #1.";
  if (!singleEmoji.test(song.emojiEasy)) return "Use one emoji for hint #2.";
  if (song.emoji.replaceAll("\uFE0F", "") === song.emojiEasy.replaceAll("\uFE0F", "")) {
    return "Choose two different emoji hints.";
  }
  return "";
}

function missingInfo(song) {
  const missing = ["id", ...SONG_TEXT_FIELDS].filter(
    (field) => typeof song[field] !== "string" || !song[field].trim(),
  );
  if (song.emoji && song.emojiEasy && emojiError(song)) missing.push("emoji hints");
  if (!validYear(song.year)) {
    missing.push("year");
  }
  for (const platform of PLATFORMS) {
    if (typeof song.links?.[platform] !== "string" || !song.links[platform].trim()) {
      missing.push(PLATFORM_LABELS[platform]);
    }
  }
  return missing;
}

function songLabel(song) {
  return `${song.title || "Untitled"}${missingInfo(song).length ? " *" : ""}`;
}

function tableValues(song) {
  return [songLabel(song), song.artist, song.year, song.difficulty ?? DEFAULT_DIFFICULTY];
}

function showMissing(song) {
  const missing = missingInfo(song);
  const error = song.emoji && song.emojiEasy && emojiError(song);
  byId("missing-info").textContent = error || (missing.length
    ? `${missing.length} field${missing.length === 1 ? "" : "s"} left to complete.`
    : "All fields complete.");
}

function saveSong() {
  if (current === null) {
    return;
  }
  markPending("catalogue", true);
  const song = current;
  if (!catalogue.includes(song)) catalogue.push(song);
  for (const name of fields) {
    const value = byId(`field-${name}`).value;
    if (PLATFORMS.includes(name)) {
      song.links ||= {};
      song.links[name] = value;
    } else {
      song[name] = name === "year" ? Number(value) : value;
    }
  }
  song.lyrics = byId("lyrics-editor").value;
  byId("song-editor-title").textContent = song.title || "Untitled";
  showMissing(song);
}

function renderSong() {
  const song = current;
  fields.forEach((name) => {
    const value = song?.[name] ?? song?.links?.[name] ??
      (song && name === "difficulty" ? DEFAULT_DIFFICULTY : "");
    // Preserve types entered directly in JSON, even outside the suggested list.
    if (name === "artistType" && value && !Array.from(byId("field-artistType").options).some((option) => option.value === value)) {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = value;
      byId("field-artistType").append(option);
    }
    byId(`field-${name}`).disabled = !song;
    byId(`field-${name}`).value = Array.isArray(value) ? value.join(", ") : value;
  });
  byId("lyrics-editor").value = song?.lyrics || "";
  byId("lyrics-editor").disabled = !song;
  if (song) {
    showMissing(song);
  } else {
    byId("missing-info").textContent = "";
  }
}

function editSong(song) {
  current = song;
  const heading = byId("song-editor-title");
  heading.textContent = song.title || "Untitled";
  renderSong();
  songEditor.showModal();
  heading.focus();
}

songEditor.addEventListener("close", () => {
  // Refresh once after editing instead of rebuilding the catalogue on every keystroke.
  if (catalogue.includes(current)) {
    renderTable();
    const edit = editButtons.get(current);
    (edit?.closest("tr").hidden ? search : edit)?.focus();
  }
  current = null;
});

/*____________________________________ SHAREABLE SONG LINKS ____________________________________*/

function renderDecades() {
  const counts = new Map();
  for (const { year } of catalogue) {
    const decade = validYear(year) ? Math.floor(year / 10) * 10 : null;
    counts.set(decade, (counts.get(decade) || 0) + 1);
  }
  const decades = [...counts.keys()].sort((a, b) => (a ?? Infinity) - (b ?? Infinity));
  const items = decades.map((decade) => {
    const item = document.createElement("div");
    const label = document.createElement("dt");
    const count = document.createElement("dd");
    label.textContent = decade === null ? "Unknown year" : `${decade}s`;
    count.textContent = counts.get(decade);
    item.append(label, count);
    return item;
  });
  byId("catalogue-decades").replaceChildren(...items);
}

const search = byId("catalogue-search");
const searchable = (text) => normalize(text).replace(/[^\p{L}\p{N}]+/gu, "");

function filterCatalogue() {
  const terms = search.value.trim().split(/\s+/).map(searchable).filter(Boolean);
  let count = 0;
  for (const row of byId("catalogue-rows").rows) {
    row.hidden = !terms.every((term) => row.dataset.search.includes(term));
    if (!row.hidden) count++;
  }
  byId("search-summary").textContent = terms.length
    ? count ? `${count} matching song${count === 1 ? "" : "s"}` : "No matching songs."
    : "";
}

search.oninput = () => {
  filterCatalogue();
  document.querySelector(".catalogue-scroll").scrollTop = 0;
};

function renderTable() {
  renderDecades();
  const count = catalogue.length;
  const countLabel = `${count} song${count === 1 ? "" : "s"}`;
  if (byId("catalogue-count").textContent !== countLabel) {
    byId("catalogue-count").textContent = countLabel;
  }
  const complete = catalogue.filter((song) => missingInfo(song).length === 0).length;
  byId("catalogue-missing").hidden = complete === count;
  const completenessLabel = `${complete} complete · ${count - complete} incomplete`;
  if (byId("catalogue-completeness").textContent !== completenessLabel) {
    byId("catalogue-completeness").textContent = completenessLabel;
  }
  const rows = document.createDocumentFragment();
  const template = byId("catalogue-row-template");
  const gameUrl = new URL("./", window.location.href);
  editButtons.clear();
  const songs = [...catalogue].sort((a, b) =>
    (a.artist || "").localeCompare(b.artist || "", "en", { sensitivity: "base" }) ||
    (a.title || "").localeCompare(b.title || "", "en", { sensitivity: "base" }),
  );
  for (const song of songs) {
    const row = template.content.firstElementChild.cloneNode(true);
    row.dataset.search = [song.title, song.artist, song.year, song.id].map((value) => searchable(String(value ?? ""))).join(" ");
    tableValues(song).forEach((value, index) => {
      row.cells[index].textContent = value || "—";
    });
    const link = row.querySelector("a");
    if (validSongId(song.id)) {
      gameUrl.searchParams.set("song", song.id);
      link.href = gameUrl.href;
      link.setAttribute("aria-label", `Link · ${song.title || "Untitled"}`);
    } else {
      link.remove();
    }
    const edit = row.querySelector("button");
    edit.setAttribute("aria-label", `Edit · ${song.title || "Untitled"}`);
    edit.onclick = () => editSong(song);
    editButtons.set(song, edit);
    rows.append(row);
  }
  byId("catalogue-rows").replaceChildren(rows);
  filterCatalogue();
  refreshDailyCatalogue();
}

/*____________________________________ EDITOR ACTIONS ____________________________________*/

byId("lyrics-editor").oninput = saveSong;
function downloadJson(filename, data) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2) + "\n"], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

byId("add").onclick = () => {
  const ids = new Set(catalogue.map((song) => song.id));
  let id;
  do {
    id = Array.from(crypto.getRandomValues(new Uint8Array(6)), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
  } while (ids.has(id));
  const song = orderedSong({
    id,
    title: "New song",
    artist: "",
    artistType: "",
    countries: "",
    genre: "",
    difficulty: DEFAULT_DIFFICULTY,
    emoji: "",
    emojiEasy: "",
    year: 2000,
    album: "",
    lyrics: "",
    links: {},
  });
  editSong(song);
};
byId("export").onclick = () => {
  try {
    const data = [...catalogue].sort(compareTitles).map(orderedSong);
    const invalid = data.find(emojiError);
    if (invalid) throw Error(`${invalid.title} — ${emojiError(invalid)}`);
    validateSongs(data);
    downloadJson("songs.json", data);
    markPending("catalogue", false);
    byId("status").textContent = "Exported songs.json. Upload it to data/ to apply your changes.";
  } catch (error) {
    byId("status").textContent = error.message;
  }
};

/*____________________________________ CATALOGUE LOADING ____________________________________*/

try {
  const response = await fetch("data/songs.json", { cache: "no-cache" });
  if (!response.ok) {
    throw Error("Cannot load songs.");
  }
  const songs = await response.json();
  if (
    !Array.isArray(songs) ||
    !songs.length ||
    songs.some((song) => !song || typeof song !== "object" || Array.isArray(song))
  ) {
    throw Error("Invalid song catalogue.");
  }
  catalogue = songs;
  byId("add").disabled = byId("export").disabled = false;
  byId("status").textContent = "";
  renderSong();
  renderTable();
} catch (error) {
  byId("status").textContent = error.message;
  byId("export").disabled = byId("add").disabled = true;
}

/*____________________________________ DAILY CHALLENGE ____________________________________*/

try {
  // Keep daily choices in sync with catalogue edits and additions.
  const tracks = catalogue;
  if (!tracks.length) {
    throw Error("Load the song catalogue before editing the daily challenge.");
  }
  const response = await fetch("data/daily.json", { cache: "no-cache" });
  if (!response.ok) {
    throw Error("Cannot load the daily challenge.");
  }
  const daily = await response.json();
  validateDaily(daily, tracks);
  const schedule = daily.schedule ??= {};
  const titles = new Map(tracks.map(({ id, title, artist }) => [id, `${title} - ${artist}`]));
  const date = byId("daily-date");
  const track = byId("daily-track");
  const clear = byId("daily-clear");
  const status = byId("daily-status");
  const completeTrackIds = () => new Set(tracks
    .filter((song) => validSongId(song.id) && missingInfo(song).length === 0)
    .map(({ id }) => id));

  refreshDailyCatalogue = () => {
    const selected = track.value;
    titles.clear();
    const options = document.createDocumentFragment();
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "Choose a track";
    options.append(placeholder);
    for (const song of tracks.filter(({ id }) => validSongId(id)).sort(compareTitles)) {
      titles.set(song.id, `${song.title} - ${song.artist}`);
      if (missingInfo(song).length) continue;
      const option = document.createElement("option");
      option.value = song.id;
      option.textContent = titles.get(song.id);
      options.append(option);
    }
    track.replaceChildren(options);
    track.value = selected;
    showDay();
  };

  const dayLabel = new Intl.DateTimeFormat("en-GB", {
    weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
  });

  function showUpcoming() {
    // Advance calendar dates independently of daylight saving time.
    const cursor = new Date(dateInZone(daily.timezone) + "T00:00:00Z");
    const rows = document.createDocumentFragment();
    for (let offset = 1; offset <= 5; offset++) {
      cursor.setUTCDate(cursor.getUTCDate() + 1);
      const day = cursor.toISOString().slice(0, 10);
      const id = dailySong(daily, day);
      const song = tracks.find((item) => item.id === id);
      const row = document.createElement("tr");
      const time = document.createElement("time");
      time.dateTime = day;
      time.textContent = dayLabel.format(cursor);
      row.insertCell().append(time);
      row.insertCell().textContent = song?.title || "Unavailable track";
      row.insertCell().textContent = song?.artist || "—";
      row.insertCell().textContent = schedule[day] ? "Scheduled" : "Rotation";
      rows.append(row);
    }
    byId("daily-upcoming").replaceChildren(rows);
    byId("upcoming-section").hidden = false;
  }

  function refreshAtMidnight() {
    setTimeout(() => {
      showUpcoming();
      refreshAtMidnight();
    }, nextDailyTime(daily.timezone) - Date.now() + 100);
  }
  refreshAtMidnight();

  function showDay() {
    const count = new Set(daily.rotation).size;
    byId("daily-summary").textContent =
      `${count} song${count === 1 ? "" : "s"} in rotation · ${daily.timezone}`;
    showUpcoming();
    const day = date.value;
    const valid = validDate(day);
    const scheduled = valid ? schedule[day] : null;
    clear.disabled = !scheduled;
    byId("daily-preview").textContent = valid
      ? `${scheduled ? "Scheduled" : "From rotation"} · ${titles.get(dailySong(daily, day))}`
      : "Choose a date to see its track.";
  }

  date.oninput = () => {
    track.value = schedule[date.value] || "";
    showDay();
  };
  byId("daily-form").onsubmit = (event) => {
    event.preventDefault();
    if (!validDate(date.value) || !completeTrackIds().has(track.value)) {
      status.textContent = "Choose a valid date and track.";
      return;
    }
    schedule[date.value] = track.value;
    markPending("daily", true);
    showDay();
    status.textContent = "Track scheduled. Export daily.json to apply the change.";
  };
  clear.onclick = () => {
    if (clear.disabled) return;
    delete schedule[date.value];
    track.value = "";
    markPending("daily", true);
    showDay();
    status.textContent = "Scheduled track removed. Export daily.json to apply the change.";
  };
  const refresh = byId("daily-refresh");
  refresh.onclick = () => {
    const rotation = [...completeTrackIds()];
    if (!rotation.length) {
      status.textContent = "Complete at least one song before refreshing the daily rotation.";
      return;
    }
    for (let index = rotation.length - 1; index > 0; index--) {
      const other = Math.floor(Math.random() * (index + 1));
      [rotation[index], rotation[other]] = [rotation[other], rotation[index]];
    }
    const today = dateInZone(daily.timezone);
    const todayId = dailySong(daily, today);
    if (rotation.includes(todayId)) schedule[today] = todayId;
    daily.rotation = rotation;
    markPending("daily", true);
    showDay();
    status.textContent = `Shuffled ${rotation.length} tracks. Export daily.json to apply the change.`;
  };
  byId("daily-export").onclick = () => {
    try {
      const completeIds = completeTrackIds();
      const data = {
        ...daily,
        rotation: daily.rotation.filter((id) => completeIds.has(id)),
        schedule: Object.fromEntries(Object.entries(schedule)
          .filter(([, id]) => completeIds.has(id))),
      };
      if (!data.rotation.length) {
        throw Error("No complete songs in the rotation. Complete a song and refresh the rotation before exporting.");
      }
      const today = dateInZone(daily.timezone);
      const todayId = dailySong(daily, today);
      if (completeIds.has(todayId)) data.schedule[today] = todayId;
      validateSongs(tracks.filter(({ id }) => completeIds.has(id)));
      validateDaily(data, tracks);
      downloadJson("daily.json", data);
      daily.rotation = data.rotation;
      for (const day of Object.keys(schedule)) delete schedule[day];
      Object.assign(schedule, data.schedule);
      date.oninput();
      markPending("daily", false);
      status.textContent = `Exported daily.json with ${data.rotation.length} complete tracks in rotation. Incomplete songs were excluded from the rotation and scheduled dates.`;
    } catch (error) {
      status.textContent = error.message;
    }
  };

  date.value = dateInZone(daily.timezone);
  refreshDailyCatalogue();
  date.oninput();
  status.textContent = "";
  refresh.disabled = false;
  byId("daily-export").disabled = false;
  byId("daily-controls").disabled = false;
} catch (error) {
  byId("daily-status").textContent = error.message;
}
