import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveTheme } from "../../app/javascript/lib/theme.js";

test("follows the system setting without a stored choice", () => {
  assert.equal(resolveTheme(null, true), "dark");
  assert.equal(resolveTheme(null, false), "light");
});

test("a stored choice overrides the system setting", () => {
  assert.equal(resolveTheme("light", true), "light");
  assert.equal(resolveTheme("dark", false), "dark");
});

test("ignores unrecognised stored values", () => {
  assert.equal(resolveTheme("sepia", true), "dark");
  assert.equal(resolveTheme("", false), "light");
});
