import { compareTitles, loadData, validDate, validateDaily, validateSongs, validSongId } from "../catalogue.js";
import { byId } from "../dom.js";
import { dailySong, dateInZone, nextDailyTime } from "../game.js";
import { downloadJson, missingInfo } from "./shared.js";

export async function setupDailyEditor(tracks, markPending) {
  if (!tracks.length) {
    throw Error("Load the song catalogue before editing the daily challenge.");
  }
  const daily = await loadData("daily");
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

  const refreshDailyCatalogue = () => {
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
    for (let offset = 1; offset <= 7; offset++) {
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
  return refreshDailyCatalogue;
}
