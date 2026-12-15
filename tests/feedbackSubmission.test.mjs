import test from "node:test";
import assert from "node:assert/strict";
import { cleanSubmission, restaurantKey } from "../lib/feedback/submission.ts";

test("restaurant request keeps only the typed fields it knows", () => {
  assert.deepEqual(
    cleanSubmission({ kind: "restaurant", name: "  Shake   Shack ", city: "Irvine", state: "CA", link: "", locations: "11-100", email: "x@y.z", deviceId: "abc" }),
    { kind: "restaurant", name: "Shake Shack", city: "Irvine", state: "CA", locations: "11-100" },
  );
});

test("restaurant request needs name, city and state", () => {
  assert.equal(cleanSubmission({ kind: "restaurant", name: "Shake Shack", city: "Irvine" }), null);
  assert.equal(cleanSubmission({ kind: "restaurant", name: "Shake Shack", city: "Irvine", state: "CA", locations: "lots" })?.locations, undefined);
});

test("feedback keeps line breaks, caps length and defaults the topic", () => {
  assert.deepEqual(cleanSubmission({ kind: "feedback", topic: "nope", message: " line one\nline two " }), { kind: "feedback", topic: "Other", message: "line one\nline two" });
  assert.equal(cleanSubmission({ kind: "feedback", topic: "Bug", message: "x".repeat(5000) }).message.length, 2000);
  assert.equal(cleanSubmission({ kind: "feedback", topic: "Bug", message: "   " }), null);
  assert.equal(cleanSubmission({ kind: "other" }), null);
  assert.equal(cleanSubmission("hello"), null);
});

test("restaurant names match loosely for the already-in-app note", () => {
  assert.equal(restaurantKey("chick fil a"), restaurantKey("Chick-fil-A"));
  assert.equal(restaurantKey("Domino’s"), restaurantKey("dominos"));
});
