import { byId } from "../dom.js";
import { createCoverage } from "../game.js";

export function createHistory(lyricWords, groups) {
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

  return function renderHistory(entries) {
    closeMatches();
    byId("history-heading").hidden = byId("history").hidden = !entries.length;
    byId("history-count").textContent = entries.length;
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
  };
}
