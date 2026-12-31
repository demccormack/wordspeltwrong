export const STORAGE_KEY = "wordspeltwrong.visitor";
export const CURRENT_VERSION = 5;

const emptyState = (now = new Date()) => ({
  version: CURRENT_VERSION,
  onboardingComplete: false,
  profile: {
    firstName: "",
    yearsExperience: "",
    innovation: "",
    flatnessPreference: "",
    favouriteWeather: "",
  },
  progress: {
    establishedAt: now.toISOString(),
    flattenings: [],
    observedEntropy: 0,
  },
  kpis: { keys: [], completed: [] },
  achievements: [],
  notifications: [],
  preferences: {
    installPromptDismissed: false,
    pushPromptDismissed: false,
    pushRegistration: "",
  },
});

// Each entry upgrades state from the version before it, so older progress survives.
const MIGRATIONS = {
  3: (state) => ({
    ...state,
    version: 3,
    preferences: { installPromptDismissed: false },
  }),
  4: ({ progress: { meetingsAvoided: _removed, ...progress }, ...state }) => ({
    ...state,
    version: 4,
    progress,
    kpis: { keys: [], completed: [] },
  }),
  5: (state) => ({
    ...state,
    version: 5,
    preferences: {
      ...state.preferences,
      pushPromptDismissed: false,
      pushRegistration: "",
    },
  }),
};

const migrate = (state) => {
  if (!state || !Number.isInteger(state.version)) return state;
  let current = state;
  while (current.version < CURRENT_VERSION && MIGRATIONS[current.version + 1]) {
    current = MIGRATIONS[current.version + 1](current);
  }
  return current;
};

const availableStorage = () => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

// Limits mirror lib/kpi.js, which cannot be imported here because this module is also loaded by Node tests.
const validKpis = (kpis) => {
  if (
    !kpis ||
    !Array.isArray(kpis.keys) ||
    !Array.isArray(kpis.completed) ||
    kpis.keys.length > 5 ||
    kpis.completed.length > 5000
  )
    return false;
  const validId = (id) =>
    typeof id === "string" && id.length > 0 && id.length <= 60;
  const validTimestamp = (value) =>
    typeof value === "string" && Number.isFinite(Date.parse(value));
  const keyIds = new Set();
  const validKey = (key) =>
    key &&
    validId(key.id) &&
    !keyIds.has(key.id) &&
    keyIds.add(key.id) &&
    typeof key.name === "string" &&
    key.name.length > 0 &&
    key.name.length <= 40 &&
    validTimestamp(key.createdAt);
  const kpiIds = new Set();
  const validKpi = (kpi) =>
    kpi &&
    validId(kpi.id) &&
    !kpiIds.has(kpi.id) &&
    kpiIds.add(kpi.id) &&
    keyIds.has(kpi.keyId) &&
    Number.isInteger(kpi.indication) &&
    kpi.indication >= 0 &&
    kpi.indication <= 200 &&
    Number.isInteger(kpi.endorsement) &&
    kpi.endorsement >= 1 &&
    kpi.endorsement <= 5 &&
    validTimestamp(kpi.at);
  return kpis.keys.every(validKey) && kpis.completed.every(validKpi);
};

const validState = (state) =>
  state &&
  state.version === CURRENT_VERSION &&
  typeof state.onboardingComplete === "boolean" &&
  state.profile &&
  typeof state.profile.firstName === "string" &&
  state.profile.firstName.length <= 40 &&
  typeof state.profile.yearsExperience === "string" &&
  state.profile.yearsExperience.length <= 100 &&
  typeof state.profile.innovation === "string" &&
  state.profile.innovation.length <= 100 &&
  typeof state.profile.flatnessPreference === "string" &&
  state.profile.flatnessPreference.length <= 100 &&
  typeof state.profile.favouriteWeather === "string" &&
  state.profile.favouriteWeather.length <= 100 &&
  state.progress &&
  typeof state.progress.establishedAt === "string" &&
  Number.isFinite(Date.parse(state.progress.establishedAt)) &&
  Array.isArray(state.progress.flattenings) &&
  state.progress.flattenings.every(
    (event) =>
      event &&
      typeof event.at === "string" &&
      Number.isFinite(Date.parse(event.at)) &&
      typeof event.day === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(event.day),
  ) &&
  Number.isSafeInteger(state.progress.observedEntropy) &&
  state.progress.observedEntropy >= 0 &&
  validKpis(state.kpis) &&
  Array.isArray(state.achievements) &&
  state.achievements.length <= 10 &&
  state.achievements.every((achievement) => typeof achievement === "string") &&
  state.preferences &&
  typeof state.preferences.installPromptDismissed === "boolean" &&
  typeof state.preferences.pushPromptDismissed === "boolean" &&
  typeof state.preferences.pushRegistration === "string" &&
  state.preferences.pushRegistration.length <= 1200 &&
  Array.isArray(state.notifications) &&
  state.notifications.length <= 4 &&
  state.notifications.every(
    (notification) =>
      typeof notification === "string" && notification.length <= 250,
  );

export const VisitorStore = {
  create: emptyState,

  load() {
    const storage = availableStorage();
    if (!storage) return null;

    try {
      const raw = storage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const state = migrate(JSON.parse(raw));
      if (!validState(state)) {
        storage.removeItem(STORAGE_KEY);
        return null;
      }

      return state;
    } catch {
      try {
        storage.removeItem(STORAGE_KEY);
      } catch {
        return null;
      }
      return null;
    }
  },

  save(state) {
    const storage = availableStorage();
    if (!storage || !validState(state)) return false;

    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch {
      return false;
    }
  },

  reset() {
    try {
      availableStorage()?.removeItem(STORAGE_KEY);
    } catch {
      return false;
    }
    return true;
  },
};
