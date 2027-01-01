import { byId, reducedMotion } from "../dom.js";
import { words } from "../game.js";

export const HINTS = [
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
export const HINT_THRESHOLDS = Object.fromEntries(HINTS);

export function createHints(song) {
  let previousHintCount = null;
  const status = byId("hint-status-text");
  const icon = document.createElement("span");
  icon.className = "auto-hint-icon";
  icon.setAttribute("role", "img");
  icon.setAttribute("aria-label", "hint");
  icon.textContent = "✦";

  return function renderHints(count, ended, upcoming) {
    const initialUnlocked = ended || count >= HINT_THRESHOLDS.initial;
    byId("initial-hint").hidden = ended;
    byId("initial").classList.toggle("hint-unlocked", initialUnlocked);
    byId("initial").textContent = initialUnlocked
      ? Array.from(words(song.title)[0].normalize("NFC"))[0].toLocaleUpperCase("en")
      : `At ${HINT_THRESHOLDS.initial} guesses`;
    const newHints = previousHintCount === null ? [] : HINTS.filter(
      ([, threshold]) => threshold > previousHintCount && threshold <= count,
    );
    const remaining = (upcoming ?? count) - count;
    byId("hint-status").hidden = ended;
    if (newHints.length) {
      const labels = newHints.map(([, , label]) => label).join(", ");
      status.replaceChildren(icon, ` unlocked: ${labels}.`);
    } else if (upcoming) {
      status.replaceChildren("Next ", icon, `: ${remaining} guess${remaining === 1 ? "" : "es"}`);
    } else {
      status.textContent = "All hints unlocked.";
    }
    if (newHints.length && !ended && !reducedMotion.matches) {
      status.animate([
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
  };
}
