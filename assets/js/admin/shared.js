import { PLATFORMS, PLATFORM_LABELS, SONG_TEXT_FIELDS, validYear } from "../catalogue.js";

// Flags, keycaps and joined emoji can contain several Unicode code points.
const singleEmoji = /^(?:\p{Regional_Indicator}{2}|[0-9#*]\uFE0F?\u20E3|\p{Extended_Pictographic}\uFE0F?\p{Emoji_Modifier}?(?:\u200D\p{Extended_Pictographic}\uFE0F?\p{Emoji_Modifier}?)*)(?![\s\S])/u;

export function emojiError(song) {
  if (!singleEmoji.test(song.emoji)) return "Use one emoji for hint #1.";
  if (!singleEmoji.test(song.emojiEasy)) return "Use one emoji for hint #2.";
  if (song.emoji.replaceAll("\uFE0F", "") === song.emojiEasy.replaceAll("\uFE0F", "")) {
    return "Choose two different emoji hints.";
  }
  return "";
}

export function missingInfo(song) {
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

export function downloadJson(filename, data) {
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
