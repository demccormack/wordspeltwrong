import { test } from "node:test";
import assert from "node:assert/strict";
import { createNavigationTracker } from "../../app/javascript/lib/navigation.js";

const origin = "https://wordspeltwrong.io";

test("knows nothing precedes a full page load", () => {
  const tracker = createNavigationTracker();
  tracker.loaded(`${origin}/kpis/new?from=kpis`);
  assert.equal(tracker.cameFrom("/kpis"), false);
});

test("remembers the page an advance visit came from", () => {
  const tracker = createNavigationTracker();
  tracker.loaded(`${origin}/`);
  tracker.visited("advance");
  tracker.loaded(`${origin}/kpis/new?from=dashboard`);
  assert.equal(tracker.cameFrom("/"), true);
  assert.equal(tracker.cameFrom(`${origin}/`), true);
  assert.equal(tracker.cameFrom("/kpis"), false);
  assert.equal(tracker.cameFrom("https://elsewhere.example/"), false);
});

test("keeps the preceding entry across replace visits", () => {
  const tracker = createNavigationTracker();
  tracker.loaded(`${origin}/kpis`);
  tracker.visited("advance");
  tracker.loaded(`${origin}/kpis/new`);
  tracker.visited("replace");
  tracker.loaded(`${origin}/kpis/new?key=abc`);
  assert.equal(tracker.cameFrom("/kpis"), true);
});

test("forgets the preceding entry after restoring from history", () => {
  const tracker = createNavigationTracker();
  tracker.loaded(`${origin}/kpis`);
  tracker.visited("advance");
  tracker.loaded(`${origin}/kpis/new`);
  tracker.visited("advance");
  tracker.loaded(`${origin}/`);
  tracker.visited("restore");
  tracker.loaded(`${origin}/kpis/new`);
  assert.equal(tracker.cameFrom("/"), false);
  assert.equal(tracker.cameFrom("/kpis"), false);
});
