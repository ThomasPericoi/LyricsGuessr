import { validateSongs, PLATFORMS, SONG_TEXT_FIELDS, validSongId, validYear, compareTitles } from "./catalogue.js";

/*____________________________________ EDITOR STATE ____________________________________*/

const byId = (id) => document.getElementById(id);
let catalogue;
let current = null;
let dirty = false;
byId("add").disabled = byId("export").disabled = true;
window.addEventListener("beforeunload", (event) => {
  if (dirty) {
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
  "Singer-songwriter",
  "Producer",
  "Electronic duo",
  "Electronic group",
  "Hip hop group",
  "Vocal group",
  "Boy band",
  "Girl group",
  "Trio",
  "Quartet",
  "Collective",
  "Choir",
  "Orchestra",
  "Ensemble",
  "Instrumentalist",
  "Composer",
  "Musical cast",
  "Virtual artist",
  "Virtual band",
  "Collaboration",
  "Other",
];

const fields = [
  "id",
  "title",
  "artist",
  "artistType",
  "countries",
  "genre",
  "emoji",
  "year",
  "album",
  ...PLATFORMS,
];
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
      emoji: "Emoji clue",
      year: "Release year",
      album: "Album",
      Spotify: "Spotify link",
      "Apple Music": "Apple Music link",
      Deezer: "Deezer link",
    }[name] || name;
  const input = document.createElement(name === "artistType" ? "select" : "input");
  if (name === "artistType") {
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "Select an artist type…";
    input.append(placeholder);
    for (const type of artistTypes) {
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
  byId("fields").append(wrap);
  if (name === "artistType") {
    input.onchange = saveSong;
  } else {
    input.oninput = saveSong;
  }
}

/*____________________________________ COMPLETENESS AND DISPLAY ____________________________________*/

function missingInfo(song) {
  const missing = ["id", ...SONG_TEXT_FIELDS].filter(
    (field) => typeof song[field] !== "string" || !song[field].trim(),
  );
  if (!validYear(song.year)) {
    missing.push("year");
  }
  for (const platform of PLATFORMS) {
    if (typeof song.links?.[platform] !== "string" || !song.links[platform].trim()) {
      missing.push(platform);
    }
  }
  return missing;
}

function optionLabel(song) {
  return `${song.title || "Untitled"}${missingInfo(song).length ? " *" : ""}`;
}

function showMissing(song) {
  const missing = missingInfo(song);
  byId("missing-info").textContent = missing.length
    ? `Missing: ${missing.join(", ")}.`
    : "All information is filled in.";
}

function saveSong() {
  if (!catalogue || current === null) {
    return;
  }
  dirty = true;
  const song = catalogue.songs[current];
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
  byId("song").selectedOptions[0].textContent = optionLabel(song);
  showMissing(song);
  renderTable();
}

function renderSong() {
  const song = current === null ? null : catalogue.songs[current];
  fields.forEach((name) => {
    const value = song?.[name] ?? song?.links?.[name] ?? "";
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

function renderList() {
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = "Select a song…";
  byId("song").replaceChildren(placeholder);
  catalogue.songs.forEach((song, index) => {
    const option = document.createElement("option");
    option.value = index;
    option.textContent = optionLabel(song);
    byId("song").append(option);
  });
  byId("song").value = current === null ? "" : String(current);
  renderSong();
  renderTable();
}

/*____________________________________ SHAREABLE SONG LINKS ____________________________________*/

function renderTable() {
  const count = catalogue.songs.length;
  const countLabel = `${count} song${count === 1 ? "" : "s"}`;
  if (byId("catalogue-count").textContent !== countLabel) {
    byId("catalogue-count").textContent = countLabel;
  }
  byId("catalogue-rows").replaceChildren();
  const songs = [...catalogue.songs].sort((a, b) =>
    (a.artist || "").localeCompare(b.artist || "", "en", { sensitivity: "base" }) ||
    (a.title || "").localeCompare(b.title || "", "en", { sensitivity: "base" }),
  );
  for (const song of songs) {
    const row = document.createElement("tr");
    for (const value of [song.title, song.artist, song.year]) {
      const cell = document.createElement("td");
      cell.textContent = value || "—";
      row.append(cell);
    }
    const cell = document.createElement("td");
    if (validSongId(song.id)) {
      const url = new URL("https://lyrics-guessr.thomaspericoi.com/");
      url.searchParams.set("song", song.id);
      const link = document.createElement("a");
      link.href = url.href;
      link.textContent = url.href;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      cell.append(link);
    } else {
      cell.textContent = "Enter a valid song ID to create a link.";
    }
    row.append(cell);
    byId("catalogue-rows").append(row);
  }
}

/*____________________________________ EDITOR ACTIONS ____________________________________*/

byId("song").onchange = () => {
  current = byId("song").value === "" ? null : Number(byId("song").value);
  renderSong();
};
byId("lyrics-editor").oninput = saveSong;
byId("add").onclick = () => {
  dirty = true;
  catalogue.songs.push({
    id: Array.from(crypto.getRandomValues(new Uint8Array(8)), (x) =>
      x.toString(16).padStart(2, "0"),
    ).join(""),
    title: "New song",
    artist: "",
    artistType: "",
    countries: "",
    genre: "",
    emoji: "",
    year: 2000,
    album: "",
    lyrics: "",
    links: {},
  });
  current = catalogue.songs.length - 1;
  renderList();
};
byId("export").onclick = () => {
  try {
    const data = [...catalogue.songs].sort(compareTitles);
    validateSongs(data);
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2) + "\n"], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "songs.json";
    document.body.append(link);
    link.click();
    link.remove();
    dirty = false;
    setTimeout(() => URL.revokeObjectURL(url), 1000);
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
  catalogue = { songs };
  byId("add").disabled = byId("export").disabled = false;
  renderList();
} catch (error) {
  byId("status").textContent = error.message;
  byId("export").disabled = byId("add").disabled = true;
}
