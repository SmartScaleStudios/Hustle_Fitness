/**
 * Shared presentation rules for exercise names and muscle labels.
 * Keep the source catalog values canonical for filtering and provenance; normalize
 * them at the library boundary so the same rules apply to every current and
 * future catalog record.
 */
const SMALL_TITLE_WORDS = new Set([
  "a", "an", "and", "as", "at", "by", "for", "from", "in", "of", "off", "on", "or", "the", "to", "with"
]);

const EQUIPMENT_SINGULARS = new Map([
  ["bands", "band"],
  ["barbells", "barbell"],
  ["cables", "cable"],
  ["dumbbells", "dumbbell"],
  ["kettlebells", "kettlebell"],
  ["medicine balls", "medicine ball"],
  ["resistance bands", "resistance band"]
]);

function cleanWhitespace(value) {
  return String(value ?? "").normalize("NFKC").replace(/\s+/g, " ").trim();
}

function normalizeEquipmentPhrase(value) {
  const phrase = cleanWhitespace(value).toLowerCase();
  return EQUIPMENT_SINGULARS.get(phrase) || phrase;
}

function containsEquipmentPhrase(title, equipmentPhrase) {
  if (!equipmentPhrase) return false;
  const escaped = equipmentPhrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|[^\\p{L}\\p{N}])${escaped}(?:s)?(?:$|[^\\p{L}\\p{N}])`, "iu").test(title);
}

/**
 * Remove only a trailing parenthetical that repeats equipment already named
 * in the title. Parentheticals describing grip, stance, tempo, or movement
 * variations are intentionally retained.
 */
export function normalizeExerciseTitle(name, equipment = "") {
  let title = cleanWhitespace(name);
  if (!title) return "Unnamed Exercise";

  const trailingParenthetical = title.match(/\s+\(([^()]*)\)\s*$/u);
  if (trailingParenthetical) {
    const descriptor = normalizeEquipmentPhrase(trailingParenthetical[1]);
    const equipmentPhrase = normalizeEquipmentPhrase(equipment);
    const baseTitle = title.slice(0, trailingParenthetical.index).trim();

    if (
      descriptor &&
      equipmentPhrase &&
      descriptor === equipmentPhrase &&
      containsEquipmentPhrase(baseTitle, equipmentPhrase)
    ) {
      title = baseTitle;
    }
  }

  // Standardize title casing without capitalizing common connector words.
  let wordIndex = 0;
  return title.replace(/\d+(?:\/\d+)?(?:['’]s)?|[\p{L}][\p{L}\p{N}'’]*/gu, (word, offset, source) => {
    const lower = word.toLocaleLowerCase("en-US");
    const isAcronym = word.length > 1 && word === word.toLocaleUpperCase("en-US");
    const followsHyphen = source[offset - 1] === "-" || source[offset - 1] === "–";
    const keepLowercase = wordIndex > 0 && SMALL_TITLE_WORDS.has(lower) && !followsHyphen;
    const formatted = isAcronym || keepLowercase
      ? (isAcronym ? word : lower)
      : `${lower.charAt(0).toLocaleUpperCase("en-US")}${lower.slice(1)}`;
    wordIndex += 1;
    return formatted;
  });
}

/** Format muscle groups and other short labels in consistent title case. */
export function formatDisplayLabel(value) {
  const label = cleanWhitespace(value);
  if (!label) return "";

  return label
    .toLocaleLowerCase("en-US")
    .replace(/(^|[\s/(-])([\p{L}])/gu, (_match, separator, letter) => `${separator}${letter.toLocaleUpperCase("en-US")}`)
    .replace(/\bi\b/gu, "I");
}

/** Muscle labels use the same capitalization convention as the rest of the UI. */
export function formatMuscleName(value) {
  return formatDisplayLabel(value);
}
