import { strict as assert } from "node:assert";
import test from "node:test";
import { relativeTime, fmtDateTime } from "./format.js";

test("relative times do not round an unfinished hour or day upward", (t) => {
  t.mock.method(Date, "now", () => Date.parse("2026-11-29T12:00:00Z"));
  assert.equal(relativeTime("2026-11-29T11:59:01Z"), "just now");
  assert.equal(relativeTime("2026-11-29T11:00:01Z"), "59m ago");
  assert.equal(relativeTime("2026-11-28T12:00:01Z"), "23h ago");
  assert.equal(relativeTime("2026-11-29T12:02:00Z"), fmtDateTime("2026-11-29T12:02:00Z"));
});
