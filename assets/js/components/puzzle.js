import { byId } from "../dom.js";
import { words } from "../game.js";
import { HINT_THRESHOLDS } from "./hints.js";

export function createPuzzle(song, lyricWords) {
  const lyricLines = song.lyrics.split(/\r?\n/);
  const firstLineIndex = lyricLines.findIndex((line) => words(line).length > 0);
  const lastLineOffset = [...lyricLines].reverse().findIndex((line) => words(line).length > 0);
  const lastLineIndex = lastLineOffset < 0 ? -1 : lyricLines.length - 1 - lastLineOffset;
  const lineHints = [
    { key: "lastLine", id: "last-line", index: lastLineIndex, label: "Last" },
    { key: "firstLine", id: "first-line", index: firstLineIndex, label: "First" },
  ];
  // Match literal title words, ignoring case only; equivalences do not apply.
  const titleWords = new Set(words(song.title).map((word) => word.normalize("NFC").toLowerCase()));

  return function renderPuzzle({ artistFound, ended, count, isCovered, highlightBefore }) {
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

    byId("title").replaceChildren(
      mask(song.title, ended, isCovered, "Title", true),
    );
    byId("artist").replaceChildren(
      document.createTextNode("By "),
      mask(song.artist, ended || artistFound, isCovered, "Artist"),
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
  };
}
