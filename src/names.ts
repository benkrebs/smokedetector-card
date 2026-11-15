/** Words removed from discovered detector names (whole words, case-insensitive). */
export const DEFAULT_NAME_STRIP_WORDS: readonly string[] = [
  // German
  "Rauchwarnmelder",
  "Heimrauchmelder",
  "Funkrauchmelder",
  "Rauchmelder",
  "Rauchalarm",
  "Feuermelder",
  "Feueralarm",
  "Brandmelder",
  "Kohlenmonoxidmelder",
  "Kohlenmonoxid-Warnmelder",
  "Kohlenmonoxid-Melder",
  "Kohlenmonoxid Melder",
  "CO-Warnmelder",
  "CO-Melder",
  "CO Melder",
  "Gasmelder",
  "Hitzemelder",
  "Wärmemelder",
  "Kombimelder",
  "Warnmelder",
  "Melder",
  // English
  "smoke and carbon monoxide detector",
  "smoke and carbon monoxide alarm",
  "smoke and CO detector",
  "smoke and CO alarm",
  "smoke & CO detector",
  "smoke & CO alarm",
  "carbon monoxide detector",
  "carbon monoxide alarm",
  "CO detector",
  "CO alarm",
  "smoke detector",
  "smoke alarm",
  "smoke sensor",
  "fire detector",
  "fire alarm",
  "heat detector",
  "heat alarm",
  // Brand
  "X-Sense",
];

const SEPARATORS = "\\s\\-–—:|·,_/";
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function wordPattern(words: readonly string[]): RegExp | undefined {
  const parts = [...new Set(words.map((w) => w.trim()).filter(Boolean))]
    .sort((a, b) => b.length - a.length)
    .map((w) => escape(w).replace(/\s+/g, "[\\s_-]+"));
  if (!parts.length) return undefined;
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${parts.join("|")})(?![\\p{L}\\p{N}])`, "giu");
}

/** "Rauchmelder Küche" → "Küche", "Smoke Detector – Hallway" → "Hallway". Falls back to the input when nothing is left. */
export function shortenName(name: string, extraWords: readonly string[] = []): string {
  const pattern = wordPattern([...DEFAULT_NAME_STRIP_WORDS, ...extraWords]);
  if (!pattern) return name;
  const short = name
    .replace(pattern, " ")
    .replace(/\(\s*\)|\[\s*\]/g, " ")
    .replace(new RegExp(`\\s*([\\-–—:|·,/])(?:[${SEPARATORS}]*[\\-–—:|·,/])+\\s*`, "g"), " $1 ")
    .replace(new RegExp(`^[${SEPARATORS}]+|[${SEPARATORS}]+$`, "g"), "")
    .replace(/\s+([:,])/g, "$1")
    .replace(/\s{2,}/g, " ")
    .trim()
    .replace(/^\((.*)\)$|^\[(.*)\]$/, "$1$2")
    .trim();
  return short || name;
}
