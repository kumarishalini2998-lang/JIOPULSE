import { strict as assert } from "node:assert";
import test from "node:test";
import { safeReturnTo } from "./authReturnTo.js";

test("return destination accepts local paths and same-origin URLs only", () => {
  const original = globalThis.window;
  try {
    const origin = "https://jiopulse.example";
    for (const [query, expected] of [
      ["returnTo=%2Fhistory%3Fpage%3D2", "/history?page=2"],
      [`returnTo=${encodeURIComponent(origin + "/reports?sort=new")}`, "/reports?sort=new"],
      ["returnTo=https%3A%2F%2Fevil.example%2F", "/"],
      ["returnTo=%2F%2Fevil.example%2F", "/"],
      ["returnTo=%5C%5Cevil.example%2F", "/"],
      ["returnTo=javascript%3Aalert(1)", "/"],
    ]) {
      globalThis.window = { location: { search: `?${query}`, origin } };
      assert.equal(safeReturnTo(), expected);
    }
  } finally {
    globalThis.window = original;
  }
});
