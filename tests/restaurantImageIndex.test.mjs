import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildRuntimeIndex } from "../scripts/restaurant-images/build-runtime-index.mjs";

// The app ships ios-runtime.json, built from the full review record ios-approved.json.
test("ios-runtime.json matches ios-approved.json (run `npm run images:index`)", () => {
  const manifest = JSON.parse(readFileSync("data/restaurant-images/ios-approved.json", "utf8"));
  const shipped = JSON.parse(readFileSync("data/restaurant-images/ios-runtime.json", "utf8"));
  assert.deepEqual(shipped, buildRuntimeIndex(manifest));
});
