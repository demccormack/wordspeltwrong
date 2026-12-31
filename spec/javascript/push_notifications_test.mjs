import { test } from "node:test";
import assert from "node:assert/strict";
import {
  applicationServerKey,
  pushPromptDue,
  registrationKey,
} from "../../app/javascript/lib/push_notifications.js";
import { VisitorStore } from "../../app/javascript/lib/visitor_store.js";

test("reminder suggestion is due after the first flattening until settled", () => {
  const state = VisitorStore.create(new Date("2026-01-01T12:00:00Z"));
  state.onboardingComplete = true;
  assert.equal(pushPromptDue(state, "default"), false);
  state.progress.flattenings.push({
    at: "2026-01-01T12:00:00Z",
    day: "2026-01-01",
  });
  assert.equal(pushPromptDue(state, "default"), true);
  assert.equal(pushPromptDue(state, "granted"), false);
  assert.equal(pushPromptDue(state, "denied"), false);
  assert.equal(pushPromptDue(state, "unsupported"), false);
  state.preferences.pushPromptDismissed = true;
  assert.equal(pushPromptDue(state, "default"), false);
  assert.equal(pushPromptDue(null, "default"), false);
});

test("decodes the base64url VAPID public key", () => {
  assert.deepEqual(
    Array.from(applicationServerKey("BAEC_-8")),
    [4, 1, 2, 255, 239],
  );
});

test("registration key changes with the time zone or endpoint", () => {
  const key = registrationKey("Europe/London", "https://push.example/a");
  assert.notEqual(
    key,
    registrationKey("Pacific/Auckland", "https://push.example/a"),
  );
  assert.notEqual(
    key,
    registrationKey("Europe/London", "https://push.example/b"),
  );
});
