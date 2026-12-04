// Key Performance Indicator (KPI) business rules. Everything here is pure, so the
// dashboard, the KPIs page and the workflow all share one source of truth.
// Callers supply the local day (see localDay in lib/flatness) and the current time.
export const MAX_KEYS = 5;
export const DAILY_ALLOWANCE = 3;
export const MAX_KEY_LENGTH = 40;
export const MAX_INDICATIONS = 5000;
export const MIN_PERFORMANCE = 0;
export const MAX_PERFORMANCE = 200;
export const DEFAULT_PERFORMANCE = 100;
export const EXPECTED_PERFORMANCE = 110;

// Ascending, contiguous and exhaustive. Colours run from red through amber and green to purple.
export const CLASSIFICATIONS = [
  { min: 0, max: 0, name: "Performance not detected", colour: "#7f1d1d" },
  { min: 1, max: 29, name: "Strategically dormant", colour: "#dc2626" },
  { min: 30, max: 59, name: "Opportunity-rich", colour: "#ea580c" },
  { min: 60, max: 84, name: "Emerging performance", colour: "#f59e0b" },
  { min: 85, max: 104, name: "Approaching expectations", colour: "#facc15" },
  { min: 105, max: 115, name: "Meeting expectations", colour: "#16a34a" },
  { min: 116, max: 129, name: "Exceeding expectations", colour: "#22c55e" },
  {
    min: 130,
    max: 149,
    name: "Delivering exceptional value",
    colour: "#14b8a6",
  },
  { min: 150, max: 174, name: "Disruptively performant", colour: "#8b5cf6" },
  { min: 175, max: 199, name: "Paradigm-shifting", colour: "#7c3aed" },
  {
    min: 200,
    max: 200,
    name: "Performing beyond recognition",
    colour: "#5b21b6",
  },
];

export const CONFIDENCE_LEVELS = [
  { level: 1, name: "Intuitively confident" },
  { level: 2, name: "Reasonably confident" },
  { level: 3, name: "Strategically confident" },
  { level: 4, name: "Confident beyond reasonable doubt" },
  { level: 5, name: "As confident as sliced bread" },
];

export const SUGGESTED_KEYS = [
  "Synergy",
  "Forward momentum",
  "Strategic alignment",
  "Stakeholder happiness",
  "Meeting density",
  "Visibility of visibility",
  "The bottom line",
  "Being across things",
  "Proactivity",
  "Moving forward",
  "Doing the needful",
  "Key Performance Indication Performance",
];

export const emptyKpis = () => ({ keys: [], indications: [] });

export const validPerformance = (value) =>
  Number.isInteger(value) &&
  value >= MIN_PERFORMANCE &&
  value <= MAX_PERFORMANCE;

export function classifyPerformance(performance) {
  return CLASSIFICATIONS.find(
    (band) => performance >= band.min && performance <= band.max,
  );
}

export const confidenceName = (level) =>
  CONFIDENCE_LEVELS.find((entry) => entry.level === level)?.name ?? "";

export const formatPerformance = (performance) => `${performance}%`;

export function normaliseKeyName(name) {
  return String(name ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_KEY_LENGTH)
    .trim();
}

const sameName = (a, b) =>
  a.localeCompare(b, "en-GB", { sensitivity: "accent" }) === 0;

export const keyById = (kpis, id) => kpis.keys.find((key) => key.id === id);

export const findKeyByName = (kpis, name) => {
  const wanted = normaliseKeyName(name);
  return wanted
    ? kpis.keys.find((key) => sameName(key.name, wanted))
    : undefined;
};

export const canIdentifyKey = (kpis) => kpis.keys.length < MAX_KEYS;

export const availableSuggestions = (kpis) =>
  SUGGESTED_KEYS.filter((name) => !findKeyByName(kpis, name));

export const totalIndicated = (kpis) => kpis.indications.length;

// Most frequently indicated first; ties go to the key indicated most recently.
export function keyStats(kpis) {
  const stats = new Map(
    kpis.keys.map((key) => [
      key.id,
      { key, count: 0, latest: null, latestAt: -Infinity, latestIndex: -1 },
    ]),
  );
  kpis.indications.forEach((indication, index) => {
    const stat = stats.get(indication.keyId);
    if (!stat) return;
    const at = Date.parse(indication.at);
    stat.count += 1;
    if (at >= stat.latestAt) {
      stat.latest = indication;
      stat.latestAt = at;
      stat.latestIndex = index;
    }
  });
  return [...stats.values()].sort(
    (a, b) =>
      b.count - a.count ||
      b.latestAt - a.latestAt ||
      b.latestIndex - a.latestIndex,
  );
}

export const topKeys = (kpis, limit = 2) => keyStats(kpis).slice(0, limit);

export function historyNewestFirst(kpis) {
  return kpis.indications
    .map((indication, index) => ({ indication, index }))
    .sort(
      (a, b) =>
        Date.parse(b.indication.at) - Date.parse(a.indication.at) ||
        b.index - a.index,
    )
    .map(({ indication }) => indication);
}

export const usedToday = (kpis, day) =>
  kpis.indications.filter((indication) => indication.day === day).length;

export const remainingToday = (kpis, day) =>
  Math.max(0, DAILY_ALLOWANCE - usedToday(kpis, day));

export const capacityPercent = (kpis, day) =>
  Math.round(
    (Math.min(DAILY_ALLOWANCE, usedToday(kpis, day)) / DAILY_ALLOWANCE) * 100,
  );

// Applies a completed KPI without mutating its input. The workflow supplies fresh ids
// per attempt, so replaying the same attempt is rejected as a duplicate.
export function submitIndication(kpis, draft, { ids, at, day }) {
  if (kpis.indications.some((indication) => indication.id === ids.indication))
    return { ok: false, reason: "duplicate" };
  if (remainingToday(kpis, day) === 0)
    return { ok: false, reason: "allowance" };
  if (kpis.indications.length >= MAX_INDICATIONS)
    return { ok: false, reason: "history-full" };
  if (!validPerformance(draft.performance))
    return { ok: false, reason: "invalid-performance" };
  if (!CONFIDENCE_LEVELS.some((entry) => entry.level === draft.confidence))
    return { ok: false, reason: "invalid-confidence" };

  let key;
  let keys = kpis.keys;
  if (draft.keyId) {
    key = keyById(kpis, draft.keyId);
  } else {
    const name = normaliseKeyName(draft.keyName);
    key = findKeyByName(kpis, name);
    if (!key && name) {
      if (!canIdentifyKey(kpis)) return { ok: false, reason: "key-limit" };
      key = { id: ids.key, name, createdAt: at };
      keys = [...keys, key];
    }
  }
  if (!key) return { ok: false, reason: "invalid-key" };

  const indication = {
    id: ids.indication,
    keyId: key.id,
    performance: draft.performance,
    classification: classifyPerformance(draft.performance).name,
    confidence: draft.confidence,
    at,
    day,
  };
  return {
    ok: true,
    key,
    indication,
    kpis: { keys, indications: [...kpis.indications, indication] },
  };
}
