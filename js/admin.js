import { validateSongs } from "./catalogue.js";

/*____________________________________ EDITOR STATE ____________________________________*/

const byId = (id) => document.getElementById(id);
let catalogue;
let current = 0;
let dirty = false;
byId("add").disabled = byId("export").disabled = true;
window.addEventListener("beforeunload", (event) => {
  if (dirty) {
    event.preventDefault();
    event.returnValue = "";
  }
});

/*____________________________________ FORM FIELDS ____________________________________*/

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
  "Spotify",
  "Apple Music",
  "Deezer",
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
      artistType: "Artist type (e.g. Female singer, Male singer, Band, Duo, DJ)",
      countries: "Artist origin (countries, separated by commas)",
      genre: "Genre",
      emoji: "Emoji clue (revealed at 50 guesses)",
      year: "Release year",
      album: "Album",
    }[name] || name;
  const input = document.createElement("input");
  input.id = label.htmlFor;
  if (name === "year") {
    input.type = "number";
  }
  wrap.append(label, input);
  byId("fields").append(wrap);
  input.oninput = saveSong;
}

/*____________________________________ COMPLETENESS AND DISPLAY ____________________________________*/

function missingInfo(song) {
  const missing = ["id", "title", "artist", "artistType", "countries", "genre", "emoji", "album", "lyrics"].filter(
    (field) => typeof song[field] !== "string" || !song[field].trim(),
  );
  if (!Number.isInteger(song.year) || song.year < 1 || song.year > 9999) {
    missing.push("year");
  }
  for (const platform of ["Spotify", "Apple Music", "Deezer"]) {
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
  if (!catalogue) {
    return;
  }
  dirty = true;
  const song = catalogue.songs[current];
  for (const name of fields) {
    const value = byId(`field-${name}`).value;
    if (["Spotify", "Apple Music", "Deezer"].includes(name)) {
      song.links ||= {};
      song.links[name] = value;
    } else {
      song[name] = name === "year" ? Number(value) : value;
    }
  }
  song.lyrics = byId("lyrics-editor").value;
  byId("song").options[current].textContent = optionLabel(song);
  showMissing(song);
  renderTable();
}

function renderSong() {
  const song = catalogue.songs[current];
  fields.forEach((name) => {
    const value = song[name] ?? song.links?.[name] ?? "";
    byId(`field-${name}`).value = Array.isArray(value) ? value.join(", ") : value;
  });
  byId("lyrics-editor").value = song.lyrics || "";
  showMissing(song);
}

function renderList() {
  byId("song").replaceChildren();
  catalogue.songs.forEach((song, index) => {
    const option = document.createElement("option");
    option.value = index;
    option.textContent = optionLabel(song);
    byId("song").append(option);
  });
  byId("song").value = current;
  renderSong();
  renderTable();
}

/*____________________________________ SHAREABLE SONG LINKS ____________________________________*/

function renderTable() {
  const count = catalogue.songs.length;
  byId("catalogue-count").textContent = `${count} song${count === 1 ? "" : "s"}`;
  byId("catalogue-rows").replaceChildren();
  const songs = [...catalogue.songs].sort((a, b) =>
    (a.artist || "").localeCompare(b.artist || "", "en", { sensitivity: "base" }) ||
    (a.title || "").localeCompare(b.title || "", "en", { sensitivity: "base" }),
  );
  for (const song of songs) {
    const row = document.createElement("tr");
    for (const value of [song.title, song.artist]) {
      const cell = document.createElement("td");
      cell.textContent = value || "—";
      row.append(cell);
    }
    const cell = document.createElement("td");
    if (song.id && /^[a-zA-Z0-9_-]+$/.test(song.id)) {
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
  current = Number(byId("song").value);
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
    const data = catalogue.songs;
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
