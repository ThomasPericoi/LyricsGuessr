import { PLATFORMS, PLATFORM_LABELS } from "../catalogue.js";
import { byId } from "../dom.js";
import { nextDailyTime } from "../game.js";

function startCountdown(timezone) {
  const nextDaily = nextDailyTime(timezone);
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

  document.addEventListener("visibilitychange", updateDailyCountdown);
  updateDailyCountdown();
}

export function showResult({ song, timezone, gaveUp, count, randomMode, date, onShare }) {
  startCountdown(timezone);
  const skipLink = document.querySelector(".skip-link");
  skipLink.href = "#victory-heading";
  skipLink.textContent = "Skip to result";
  byId("victory-heading").textContent = gaveUp ? "Not solved" : "You got it!";
  document.querySelector(".result-track").hidden = false;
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

  /*____________________________________ RESULT SHARING ____________________________________*/

  const shareURL = new URL(
    document.querySelector('link[rel="canonical"]')?.href || "./",
    location.href,
  );
  shareURL.search = new URLSearchParams(
    randomMode ? { song: song.id } : { daily: date },
  );
  const shareSummary = () =>
    `Lyrics Guessr · ${randomMode ? "Random" : date}\n${gaveUp ? "Not solved - gave up after" : "Found in"} ${count} guess${count <= 1 ? "" : "es"}.`;
  const shareText = () => `${shareSummary()}\n${shareURL.href}`;
  const share = byId("share");
  const shareArea = byId("share-output");
  const shareStatus = byId("share-status");
  share.onclick = async () => {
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
          onShare();
          return;
        } catch (error) {
          if (error.name === "AbortError") return;
        }
      }
      await navigator.clipboard.writeText(shareText());
      onShare();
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
