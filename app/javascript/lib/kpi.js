// Key Performance Indicator (KPI) business rules. Everything here is pure, so the
// dashboard, the KPIs page and the workflow all share one source of truth.
// Callers supply the local day (see localDay in lib/flatness) and the current time.
export const MAX_KEYS = 5;
export const DAILY_ALLOWANCE = 3;
export const MAX_KEY_LENGTH = 40;
export const MAX_COMPLETED = 5000;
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

export const emptyKpis = () => ({ keys: [], completed: [] });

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

export const canLocateKey = (kpis) => kpis.keys.length < MAX_KEYS;

export const SUGGESTION_COUNT = 5;

// A random subset of the suggestions the visitor hasn't already located.
export function availableSuggestions(
  kpis,
  count = SUGGESTION_COUNT,
  random = Math.random,
) {
  const pool = SUGGESTED_KEYS.filter((name) => !findKeyByName(kpis, name));
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

export const totalIndicated = (kpis) => kpis.completed.length;

// Most frequently indicated first; ties go to the key indicated most recently.
export function keyStats(kpis) {
  const stats = new Map(
    kpis.keys.map((key) => [
      key.id,
      { key, count: 0, latest: null, latestAt: -Infinity, latestIndex: -1 },
    ]),
  );
  kpis.completed.forEach((kpi, index) => {
    const stat = stats.get(kpi.keyId);
    if (!stat) return;
    const at = Date.parse(kpi.at);
    stat.count += 1;
    if (at >= stat.latestAt) {
      stat.latest = kpi;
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
  return kpis.completed
    .map((kpi, index) => ({ kpi, index }))
    .sort(
      (a, b) =>
        Date.parse(b.kpi.at) - Date.parse(a.kpi.at) || b.index - a.index,
    )
    .map(({ kpi }) => kpi);
}

// Local calendar day (YYYY-MM-DD), matching localDay in lib/flatness.
export const dayOf = (iso) => {
  const date = new Date(iso);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

export const usedToday = (kpis, day) =>
  kpis.completed.filter((kpi) => dayOf(kpi.at) === day).length;

export const remainingToday = (kpis, day) =>
  Math.max(0, DAILY_ALLOWANCE - usedToday(kpis, day));

export const capacityPercent = (kpis, day) =>
  Math.round(
    (Math.min(DAILY_ALLOWANCE, usedToday(kpis, day)) / DAILY_ALLOWANCE) * 100,
  );

// Completes a KPI from its three workflow outcomes: where the key was located, the
// indication of its performance and the endorsement of that indication. Nothing is
// mutated. Each workflow attempt carries its own id, so replaying one is a duplicate.
export function completeKpi(
  kpis,
  { id, location, indication, endorsement },
  { at, newKeyId },
) {
  if (kpis.completed.some((kpi) => kpi.id === id))
    return { ok: false, reason: "duplicate" };
  if (remainingToday(kpis, dayOf(at)) === 0)
    return { ok: false, reason: "allowance" };
  if (kpis.completed.length >= MAX_COMPLETED)
    return { ok: false, reason: "history-full" };
  if (!validPerformance(indication))
    return { ok: false, reason: "invalid-indication" };
  if (!CONFIDENCE_LEVELS.some((entry) => entry.level === endorsement))
    return { ok: false, reason: "invalid-endorsement" };

  let key;
  let keys = kpis.keys;
  if (location.keyId) {
    key = keyById(kpis, location.keyId);
  } else {
    const name = normaliseKeyName(location.keyName);
    key = findKeyByName(kpis, name);
    if (!key && name) {
      if (!canLocateKey(kpis)) return { ok: false, reason: "key-limit" };
      key = { id: newKeyId, name, createdAt: at };
      keys = [...keys, key];
    }
  }
  if (!key) return { ok: false, reason: "invalid-location" };

  const kpi = {
    id,
    keyId: key.id,
    indication,
    endorsement,
    at,
  };
  return {
    ok: true,
    key,
    kpi,
    kpis: { keys, completed: [...kpis.completed, kpi] },
  };
}
