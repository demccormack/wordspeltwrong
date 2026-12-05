import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CLASSIFICATIONS,
  DAILY_ALLOWANCE,
  MAX_KEYS,
  availableSuggestions,
  SUGGESTED_KEYS,
  capacityPercent,
  classifyPerformance,
  emptyKpis,
  findKeyByName,
  historyNewestFirst,
  keyStats,
  normaliseKeyName,
  remainingToday,
  completeKpi,
  topKeys,
  totalIndicated,
} from "../../app/javascript/lib/kpi.js";
import {
  needleRotation,
  offsetToValue,
} from "../../app/javascript/lib/kpi_gauge.js";
import {
  CURRENT_VERSION,
  STORAGE_KEY,
  VisitorStore,
} from "../../app/javascript/lib/visitor_store.js";

const DAY = "2026-03-10";
// Local-time timestamps keep the derived calendar day independent of the test machine's zone.
const at = (minutes, day = DAY) => {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date, 12, minutes).toISOString();
};

let counter = 0;
const draftOf = ({ keyId, keyName, performance = 110, confidence = 3 }) => ({
  location: keyId ? { keyId } : { keyName },
  indication: performance,
  endorsement: confidence,
});
const indicate = (kpis, draft, options = {}) => {
  counter += 1;
  return completeKpi(
    kpis,
    { id: `kpi-${counter}`, ...draftOf(draft) },
    {
      newKeyId: `key-${counter}`,
      at: options.at ?? at(counter, options.day),
    },
  );
};
const must = (result) => {
  assert.ok(result.ok, `expected success, got ${result.reason}`);
  return result.kpis;
};

test("key performance classification boundaries", () => {
  const expected = [
    [0, "Performance not detected"],
    [1, "Strategically dormant"],
    [29, "Strategically dormant"],
    [30, "Opportunity-rich"],
    [59, "Opportunity-rich"],
    [60, "Emerging performance"],
    [84, "Emerging performance"],
    [85, "Approaching expectations"],
    [100, "Approaching expectations"],
    [104, "Approaching expectations"],
    [105, "Meeting expectations"],
    [110, "Meeting expectations"],
    [115, "Meeting expectations"],
    [116, "Exceeding expectations"],
    [129, "Exceeding expectations"],
    [130, "Delivering exceptional value"],
    [149, "Delivering exceptional value"],
    [150, "Disruptively performant"],
    [174, "Disruptively performant"],
    [175, "Paradigm-shifting"],
    [199, "Paradigm-shifting"],
    [200, "Performing beyond recognition"],
  ];
  for (const [value, name] of expected) {
    assert.equal(classifyPerformance(value).name, name, `${value}%`);
  }
  for (let value = 0; value <= 200; value += 1) {
    assert.equal(
      CLASSIFICATIONS.filter((band) => value >= band.min && value <= band.max)
        .length,
      1,
      `${value}% belongs to exactly one band`,
    );
  }
});

test("completing key performance indications counts each one exactly once", () => {
  let kpis = emptyKpis();
  assert.equal(totalIndicated(kpis), 0);
  kpis = must(indicate(kpis, { keyName: "Synergy", performance: 0 }));
  assert.equal(totalIndicated(kpis), 1);
  kpis = must(indicate(kpis, { keyId: kpis.keys[0].id, performance: 200 }));
  assert.equal(totalIndicated(kpis), 2);
  assert.equal(kpis.keys.length, 1);
  assert.equal(
    classifyPerformance(kpis.completed[0].indication).name,
    "Performance not detected",
  );
  assert.equal(kpis.completed[0].endorsement, 3);
});

test("a new key is only committed by a successful submission", () => {
  const kpis = emptyKpis();
  assert.equal(indicate(kpis, { keyName: "Synergy", confidence: 9 }).ok, false);
  assert.equal(
    indicate(kpis, { keyName: "Synergy", performance: 201 }).reason,
    "invalid-indication",
  );
  assert.equal(
    indicate(kpis, { keyName: "Synergy", performance: 1.5 }).reason,
    "invalid-indication",
  );
  assert.equal(indicate(kpis, { keyName: "   " }).reason, "invalid-location");
  assert.equal(indicate(kpis, { keyId: "missing" }).reason, "invalid-location");
  assert.deepEqual(kpis, emptyKpis());
});

test("keys are unique regardless of case and spacing", () => {
  let kpis = must(indicate(emptyKpis(), { keyName: "  Forward   momentum " }));
  assert.equal(kpis.keys[0].name, "Forward momentum");
  kpis = must(indicate(kpis, { keyName: "FORWARD MOMENTUM" }));
  assert.equal(kpis.keys.length, 1);
  assert.equal(findKeyByName(kpis, "forward momentum").id, kpis.keys[0].id);
  const suggestions = availableSuggestions(kpis, SUGGESTED_KEYS.length);
  assert.equal(suggestions.length, SUGGESTED_KEYS.length - 1);
  assert.ok(!suggestions.includes("Forward momentum"));
  assert.equal(normaliseKeyName("x".repeat(100)).length, 40);
});

test("at most five keys, but existing keys remain usable", () => {
  let kpis = emptyKpis();
  for (let index = 0; index < MAX_KEYS; index += 1) {
    kpis = must(
      indicate(
        kpis,
        { keyName: `Key ${index}` },
        { day: `2026-03-0${index + 1}` },
      ),
    );
  }
  assert.equal(kpis.keys.length, MAX_KEYS);
  assert.equal(indicate(kpis, { keyName: "Sixth key" }).reason, "key-limit");
  kpis = must(indicate(kpis, { keyId: kpis.keys[2].id }));
  kpis = must(indicate(kpis, { keyName: "key 3" }));
  assert.equal(kpis.keys.length, MAX_KEYS);
  assert.equal(totalIndicated(kpis), MAX_KEYS + 2);
});

test("key popularity is by count, ties broken by the most recent", () => {
  let kpis = emptyKpis();
  const days = ["2026-03-01", "2026-03-02", "2026-03-03", "2026-03-04"];
  kpis = must(
    indicate(kpis, { keyName: "A" }, { day: days[0], at: at(1, days[0]) }),
  );
  kpis = must(
    indicate(kpis, { keyName: "B" }, { day: days[0], at: at(2, days[0]) }),
  );
  kpis = must(
    indicate(kpis, { keyName: "C" }, { day: days[0], at: at(3, days[0]) }),
  );
  assert.deepEqual(
    topKeys(kpis).map(({ key }) => key.name),
    ["C", "B"],
  );
  kpis = must(
    indicate(
      kpis,
      { keyName: "A", performance: 42 },
      { day: days[1], at: at(1, days[1]) },
    ),
  );
  kpis = must(
    indicate(
      kpis,
      { keyName: "B", performance: 7 },
      { day: days[2], at: at(1, days[2]) },
    ),
  );
  kpis = must(
    indicate(
      kpis,
      { keyName: "B", performance: 150 },
      { day: days[3], at: at(1, days[3]) },
    ),
  );
  const stats = keyStats(kpis);
  assert.deepEqual(
    stats.map(({ key, count }) => [key.name, count]),
    [
      ["B", 3],
      ["A", 2],
      ["C", 1],
    ],
  );
  assert.equal(topKeys(kpis, 1).length, 1);
  assert.equal(stats[0].latest.indication, 150);
  assert.equal(stats[1].latest.indication, 42);
  assert.equal(historyNewestFirst(kpis)[0].indication, 150);
  assert.equal(historyNewestFirst(kpis).at(-1).at, at(1, days[0]));
});

test("three key performance indications per day, replenished the next day", () => {
  let kpis = emptyKpis();
  assert.equal(remainingToday(kpis, DAY), DAILY_ALLOWANCE);
  kpis = must(indicate(kpis, { keyName: "A" }));
  kpis = must(indicate(kpis, { keyName: "B" }));
  assert.equal(remainingToday(kpis, DAY), 1);
  assert.equal(capacityPercent(kpis, DAY), 67);
  kpis = must(indicate(kpis, { keyName: "A" }));
  assert.equal(remainingToday(kpis, DAY), 0);
  assert.equal(capacityPercent(kpis, DAY), 100);

  const refused = indicate(kpis, { keyName: "C" });
  assert.equal(refused.reason, "allowance");
  assert.equal(totalIndicated(kpis), 3);

  assert.equal(remainingToday(kpis, "2026-03-11"), DAILY_ALLOWANCE);
  kpis = must(
    indicate(
      kpis,
      { keyName: "A" },
      { day: "2026-03-11", at: at(5, "2026-03-11") },
    ),
  );
  assert.equal(remainingToday(kpis, "2026-03-11"), 2);
  assert.equal(remainingToday(kpis, DAY), 0);
});

test("replaying a submission is rejected as a duplicate", () => {
  const options = { newKeyId: "key-same", at: at(1) };
  const draft = {
    id: "kpi-same",
    ...draftOf({ keyName: "Synergy", confidence: 5 }),
  };
  const first = completeKpi(emptyKpis(), draft, options);
  assert.ok(first.ok);
  const second = completeKpi(first.kpis, draft, options);
  assert.equal(second.reason, "duplicate");
  assert.equal(totalIndicated(first.kpis), 1);
});

test("the gauge maps pointer positions onto 0–200%", () => {
  assert.equal(offsetToValue(-100, 0.001), 0);
  assert.equal(offsetToValue(0, 100), 100);
  assert.equal(offsetToValue(100, 0.001), 200);
  assert.equal(offsetToValue(-100, -50), 0);
  assert.equal(offsetToValue(100, -50), 200);
  assert.equal(offsetToValue(-100, 100), 50);
  assert.equal(offsetToValue(100, 100), 150);
  assert.equal(needleRotation(0), -90);
  assert.equal(needleRotation(100), 0);
  assert.equal(needleRotation(200), 90);
});

const memoryStorage = () => {
  let saved;
  globalThis.window = {
    localStorage: {
      getItem: () => saved,
      setItem: (_key, value) => {
        saved = value;
      },
      removeItem: () => {
        saved = null;
      },
    },
  };
  return {
    read: () => saved,
    write: (value) => {
      saved = value;
    },
  };
};

test("key performance indications persist and invalid records are rejected", () => {
  const storage = memoryStorage();
  const state = VisitorStore.create();
  state.onboardingComplete = true;
  state.kpis = must(indicate(emptyKpis(), { keyName: "Synergy" }));
  assert.ok(VisitorStore.save(state));
  assert.deepEqual(VisitorStore.load().kpis, state.kpis);

  for (const damage of [
    (kpis) => (kpis.completed[0].keyId = "missing"),
    (kpis) => (kpis.completed[0].indication = 201),
    (kpis) => (kpis.completed[0].endorsement = 6),
    (kpis) => kpis.completed.push({ ...kpis.completed[0] }),
    (kpis) => kpis.keys.push({ ...kpis.keys[0] }),
    (kpis) => (kpis.completed[0].at = "yesterday"),
  ]) {
    const broken = structuredClone(state);
    damage(broken.kpis);
    assert.equal(VisitorStore.save(broken), false);
  }

  const crowded = structuredClone(state);
  for (let index = 1; index <= MAX_KEYS; index += 1) {
    crowded.kpis.keys.push({
      id: `extra-${index}`,
      name: `Extra ${index}`,
      createdAt: at(1),
    });
  }
  assert.equal(VisitorStore.save(crowded), false);
  assert.ok(storage.read());
});

test("version 3 progress migrates, dropping meetings avoided", () => {
  const storage = memoryStorage();
  const legacy = VisitorStore.create();
  legacy.version = 3;
  legacy.onboardingComplete = true;
  legacy.profile.firstName = "Taylor";
  legacy.progress.meetingsAvoided = 4;
  legacy.progress.flattenings = [{ at: at(1), day: DAY }];
  delete legacy.kpis;
  storage.write(JSON.stringify(legacy));

  const migrated = VisitorStore.load();
  assert.equal(migrated.version, CURRENT_VERSION);
  assert.equal(migrated.profile.firstName, "Taylor");
  assert.equal(migrated.progress.flattenings.length, 1);
  assert.ok(!("meetingsAvoided" in migrated.progress));
  assert.deepEqual(migrated.kpis, emptyKpis());
  assert.ok(STORAGE_KEY);
});

test("only five unused suggestions are offered, chosen at random", () => {
  const first = availableSuggestions(emptyKpis());
  assert.equal(first.length, 5);
  assert.equal(new Set(first).size, 5);
  const reversed = availableSuggestions(emptyKpis(), 5, () => 0);
  const unshuffled = availableSuggestions(emptyKpis(), 5, () => 0.999);
  assert.notDeepEqual(reversed, unshuffled);
  const kpis = must(indicate(emptyKpis(), { keyName: reversed[0] }));
  assert.ok(!availableSuggestions(kpis, 100).includes(reversed[0]));
});
