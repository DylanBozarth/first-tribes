// Canonical character shape and stat-check helpers.
//
// Design:
//   The raw stat value is the same regardless of sex — a male with Charisma 5
//   and a female with Charisma 5 both have Charisma 5. What differs is the
//   THRESHOLDS checks use. A door may require Charisma >= 7 for male and
//   >= 5 for female. All gameplay content expresses that difference per-check,
//   not in the character sheet. This leaves room for story and dialog branches
//   that key off the sex itself, independent of the stat.
//
// Every interaction (doors, dialog, combat, encounters) MUST go through
// `passesCheck` so sex is always consulted and we have a single place to log
// or extend the rule later.

export const STAT_DEFS = [
  {
    id: "strength",
    name: "Strength",
    icon: "💪",
    description: "Raw physical power. Melee damage, carry weight.",
  },
  {
    id: "endurance",
    name: "Endurance",
    icon: "🏃",
    description: "Stamina and resistance to fatigue over long journeys.",
  },
  {
    id: "vitality",
    name: "Vitality",
    icon: "❤️",
    description: "Health, recovery, and resistance to wounds and disease.",
  },
  {
    id: "piety",
    name: "Piety",
    icon: "🙏",
    description: "Devotion. Standing with the spirits and the divine.",
  },
  {
    id: "charisma",
    name: "Charisma",
    icon: "💬",
    description: "Presence and persuasion. Sway others with your word.",
  },
];

export const STAT_IDS = STAT_DEFS.map((def) => def.id);

export const STAT_BASE = 5;
export const STAT_MIN = 1;
export const STAT_MAX = 10;
export const STAT_POINT_POOL = 10;

export const SEXES = ["male", "female"];

export function defaultStats() {
  const stats = {};
  for (const def of STAT_DEFS) {
    stats[def.id] = STAT_BASE;
  }
  return stats;
}

export function totalSpent(stats) {
  let total = 0;
  for (const def of STAT_DEFS) {
    total += (stats[def.id] ?? STAT_BASE) - STAT_BASE;
  }
  return total;
}

export function createCharacter(sex, stats) {
  if (!SEXES.includes(sex)) {
    throw new Error(`Unknown sex: ${sex}`);
  }
  const normalized = {};
  for (const def of STAT_DEFS) {
    const raw = stats?.[def.id] ?? STAT_BASE;
    normalized[def.id] = Math.max(STAT_MIN, Math.min(STAT_MAX, raw));
  }
  return {
    sex,
    stats: normalized,
    languages: defaultLanguages(),
    injuries: [],
    effects: [],
    needs: defaultNeeds(),
  };
}

export function getBaseStat(character, statId) {
  return character?.stats?.[statId] ?? 0;
}

// The gameplay-facing stat value: base plus every injury and effect modifier.
// `passesCheck` and every content gate goes through this, so a broken leg or
// a blessing is applied automatically.
export function getStat(character, statId) {
  return getBaseStat(character, statId) + getStatModifiers(character, statId);
}

// Normalize a threshold argument into { male, female }.
// Accepts:
//   - a number (same requirement for both sexes): 5
//   - a partial object:                         { male: 7 }
//   - a full object:                             { male: 7, female: 5 }
export function normalizeThreshold(threshold) {
  if (typeof threshold === "number") {
    return { male: threshold, female: threshold };
  }
  return {
    male: threshold?.male ?? Infinity,
    female: threshold?.female ?? Infinity,
  };
}

export function thresholdFor(character, threshold) {
  const normalized = normalizeThreshold(threshold);
  return normalized[character?.sex] ?? Infinity;
}

// The single entry point every gate must go through.
//
// Examples:
//   passesCheck(character, "charisma", 5)                   // same for both
//   passesCheck(character, "charisma", { male: 7, female: 5 })
//   passesCheck(character, "strength", { male: 8, female: 6 })
//
// Returns true when the character's stat meets or beats the threshold
// for their sex.
export function passesCheck(character, statId, threshold) {
  const value = getStat(character, statId);
  const required = thresholdFor(character, threshold);
  return value >= required;
}

// Rich result for UIs that want to show how close the player came.
export function describeCheck(character, statId, threshold) {
  const value = getStat(character, statId);
  const required = thresholdFor(character, threshold);
  return {
    statId,
    value,
    required,
    passes: value >= required,
    sex: character?.sex,
  };
}

// ============================================================================
// Languages, injuries, and temporary effects
// ============================================================================
//
// A character also carries three mutable lists that content and encounters
// write to as the game unfolds:
//
//   languages — { [langId]: proficiency }  "basic" | "fluent" | "native"
//   injuries  — persistent harms (broken leg, scar, curse) until healed
//   effects   — transient buffs and debuffs with a `duration` counter
//
// Both injuries and effects can carry `statMods: { [statId]: delta }` which
// `getStat` sums automatically, so a -2 strength injury or a +1 charisma
// blessing changes checks without any extra wiring at the call site.
//
// All helpers are PURE: they take a character and return a new one. Never
// mutate `character.injuries` or `character.effects` in place — the React
// state must see a new reference to re-render.

// ---------- Languages ----------
// A character's language knowledge is a map { [langId]: percent } where
// percent is an integer 1–100. Absent from the map means the character has
// never been exposed to that tongue. 100 means native-level fluency.
//
// Content gates a language by minimum percent, e.g. a riddle in Old Speech
// might require 60. UIs can translate a percent into a band label with
// `fluencyTier(percent)` for display.

export const LANGUAGES = [
  { id: "common", name: "Common Tongue" },
  { id: "old_speech", name: "Old Speech" },
  { id: "spirit_tongue", name: "Spirit Tongue" },
  { id: "trade_cant", name: "Trade Cant" },
];

export const FLUENCY_MIN = 1;
export const FLUENCY_MAX = 100;

// Ordered thresholds — first match wins when scanning from the top down.
export const FLUENCY_TIERS = [
  { id: "native", label: "Native", min: 95 },
  { id: "fluent", label: "Fluent", min: 70 },
  { id: "conversational", label: "Conversational", min: 40 },
  { id: "basic", label: "Basic", min: 15 },
  { id: "stumbling", label: "Stumbling", min: 1 },
];

export function defaultLanguages() {
  return { common: 100 };
}

function clampFluency(percent) {
  if (!Number.isFinite(percent)) {
    return 0;
  }
  const rounded = Math.round(percent);
  if (rounded < FLUENCY_MIN) {
    return 0;
  }
  if (rounded > FLUENCY_MAX) {
    return FLUENCY_MAX;
  }
  return rounded;
}

// Returns the learned percentage (1–100) or 0 if the language is unknown.
export function getFluency(character, langId) {
  return character?.languages?.[langId] ?? 0;
}

export function fluencyTier(percent) {
  if (!percent || percent < FLUENCY_MIN) {
    return null;
  }
  for (const tier of FLUENCY_TIERS) {
    if (percent >= tier.min) {
      return tier;
    }
  }
  return null;
}

// True when the character knows `langId` at least at `minPercent`.
// Default minPercent of 1 just asks "has any exposure?".
export function knowsLanguage(character, langId, minPercent = FLUENCY_MIN) {
  const have = getFluency(character, langId);
  return have >= minPercent && have >= FLUENCY_MIN;
}

// Set a language to a specific percentage. Pass 0 (or anything below 1)
// to drop the language from the character entirely.
export function setFluency(character, langId, percent) {
  const clamped = clampFluency(percent);
  const next = { ...(character.languages ?? {}) };
  if (clamped < FLUENCY_MIN) {
    delete next[langId];
  } else {
    next[langId] = clamped;
  }
  return { ...character, languages: next };
}

// Adjust by a delta — negative values forget, positive values practice.
// Newly-exposed languages start from 0, so `practiceLanguage(ch, "old_speech", 5)`
// moves them from 0 to 5%.
export function practiceLanguage(character, langId, delta) {
  const current = getFluency(character, langId);
  return setFluency(character, langId, current + delta);
}

// Back-compat alias — callers that just want to "teach" a language at a
// starting percent. Default is a basic 15%.
export function learnLanguage(character, langId, percent = 15) {
  return setFluency(character, langId, percent);
}

export function forgetLanguage(character, langId) {
  return setFluency(character, langId, 0);
}

// ---------- Injuries ----------
// An injury: { id, name, severity?, description?, statMods?: { [statId]: number } }
// `id` is unique per injury instance (use `crypto.randomUUID()` or a counter).

export function getInjuries(character) {
  return character?.injuries ?? [];
}

export function hasInjury(character, injuryId) {
  return getInjuries(character).some((i) => i.id === injuryId);
}

export function addInjury(character, injury) {
  return { ...character, injuries: [...getInjuries(character), injury] };
}

export function healInjury(character, injuryId) {
  return {
    ...character,
    injuries: getInjuries(character).filter((i) => i.id !== injuryId),
  };
}

export function healAllInjuries(character) {
  return { ...character, injuries: [] };
}

// ---------- Temporary effects ----------
// An effect: { id, name, description?, duration, source?, statMods?: { ... } }
// `duration` ticks toward 0; call `tickEffects(character)` after each world
// step (move, turn, encounter — whatever unit you choose). At 0 the effect
// drops off automatically.

export function getEffects(character) {
  return character?.effects ?? [];
}

export function hasEffect(character, effectId) {
  return getEffects(character).some((e) => e.id === effectId);
}

export function addEffect(character, effect) {
  const duration = effect.duration ?? 1;
  return {
    ...character,
    effects: [...getEffects(character), { ...effect, duration }],
  };
}

export function removeEffect(character, effectId) {
  return {
    ...character,
    effects: getEffects(character).filter((e) => e.id !== effectId),
  };
}

export function tickEffects(character, ticks = 1) {
  const next = getEffects(character)
    .map((e) => ({ ...e, duration: e.duration - ticks }))
    .filter((e) => e.duration > 0);
  return { ...character, effects: next };
}

// ---------- Combined modifiers ----------
// Everything that touches a stat (injuries, effects, and future sources we
// register here) is summed in one place.

export function getStatModifiers(character, statId) {
  let delta = 0;
  for (const injury of getInjuries(character)) {
    delta += injury.statMods?.[statId] ?? 0;
  }
  for (const effect of getEffects(character)) {
    delta += effect.statMods?.[statId] ?? 0;
  }
  return delta;
}

// ============================================================================
// Needs: hunger, thirst, fatigue
// ============================================================================
//
// Each need is an integer 0–100. 100 means fully sated / rested. Actions
// drain them; eating / drinking / resting restore them. Content that wants to
// react to starvation or exhaustion should read via `getNeed`.

export const NEED_DEFS = [
  {
    id: "hunger",
    name: "Hunger",
    icon: "🍖",
    tone: "#f97316",
    description: "How well-fed the character is.",
  },
  {
    id: "thirst",
    name: "Thirst",
    icon: "💧",
    tone: "#38bdf8",
    description: "How hydrated the character is.",
  },
  {
    id: "fatigue",
    name: "Fatigue",
    icon: "😴",
    tone: "#a855f7",
    description: "How rested the character is.",
  },
];

export const NEED_MIN = 0;
export const NEED_MAX = 100;

export function defaultNeeds() {
  const needs = {};
  for (const def of NEED_DEFS) {
    needs[def.id] = NEED_MAX;
  }
  return needs;
}

function clampNeed(value) {
  if (!Number.isFinite(value)) {
    return 0;
  }
  if (value < NEED_MIN) {
    return NEED_MIN;
  }
  if (value > NEED_MAX) {
    return NEED_MAX;
  }
  return Math.round(value);
}

export function getNeed(character, needId) {
  return character?.needs?.[needId] ?? 0;
}

export function setNeed(character, needId, value) {
  return {
    ...character,
    needs: { ...(character.needs ?? {}), [needId]: clampNeed(value) },
  };
}

// delta positive = restore (eat, drink, rest), negative = drain.
export function adjustNeed(character, needId, delta) {
  return setNeed(character, needId, getNeed(character, needId) + delta);
}

// Apply several deltas at once: adjustNeeds(ch, { hunger: -2, thirst: -3 })
export function adjustNeeds(character, deltas) {
  const next = { ...(character.needs ?? {}) };
  for (const def of NEED_DEFS) {
    if (deltas[def.id] !== undefined) {
      next[def.id] = clampNeed((next[def.id] ?? 0) + deltas[def.id]);
    }
  }
  return { ...character, needs: next };
}

