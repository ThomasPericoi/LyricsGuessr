import {
  DEFAULT_DIFFICULTY,
  DIFFICULTIES,
  PLATFORMS,
  PLATFORM_LABELS,
  compareTitles,
  loadData,
  validateSongs,
  validSongId,
  validYear,
} from "./catalogue.js";
import { byId, revealPage } from "./dom.js";
import { normalize } from "./game.js";
import { setupDailyEditor } from "./admin/daily.js";
import { downloadJson, emojiError, missingInfo } from "./admin/shared.js";

globalThis.AsciiPrinter?.printRandom("music");

/*____________________________________ EDITOR STATE ____________________________________*/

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

let refreshDailyCatalogue = () => { };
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
    byId("status").textContent = "Exported songs.json. Upload it to assets/data/ to apply your changes.";
  } catch (error) {
    byId("status").textContent = error.message;
  }
};

/*____________________________________ CATALOGUE LOADING ____________________________________*/

try {
  const songs = await loadData("songs");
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
  refreshDailyCatalogue = await setupDailyEditor(catalogue, markPending);
} catch (error) {
  byId("daily-status").textContent = error.message;
} finally {
  revealPage();
}
