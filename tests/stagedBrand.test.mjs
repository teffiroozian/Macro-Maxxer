import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { brandCoverColor } from "../lib/native/brandColors.ts";

const staged = JSON.parse(readFileSync(new URL("./fixtures/first-launch/staged-preview.json", import.meta.url), "utf8"));
const logos = JSON.parse(readFileSync(new URL("../data/restaurant-logos.json", import.meta.url), "utf8")).logos;
// Restaurants staged by the trial import engine, which adds the logo and cover color (scripts/pipeline/trial/brand.mjs).
const PIPELINE = ["tacobell", "wendys", "bk", "canes", "fiveguys", "dominos"];

test("every engine-staged restaurant carries its logo and cover color", () => {
  const byId = Object.fromEntries(staged.restaurants.map((r) => [r.entry.id, r.entry]));
  for (const id of PIPELINE) {
    const entry = byId[id];
    assert.ok(entry, `${id} is staged`);
    assert.equal(entry.logo, `/restaurants/${id}/brand/logo.svg`, `${id} logo`);
    assert.ok(existsSync(new URL(`../public${entry.logo}`, import.meta.url)), `${id} logo file`);
    assert.match(entry.coverColor, /^#[0-9A-F]{6}$/, `${id} cover color`);
    assert.equal(logos[id]?.path, entry.logo, `${id} recorded in restaurant-logos.json`);
    assert.equal(brandCoverColor(id, entry.coverColor), entry.coverColor);
  }
});

test("Domino's: the official mark and its blue", () => {
  const entry = staged.restaurants.find((r) => r.entry.id === "dominos").entry;
  assert.equal(entry.coverColor, "#0090E2");
  assert.match(logos.dominos.sourceUrl, /^https:\/\/www\.dominos\.com\//);
  assert.match(readFileSync(new URL("../public/restaurants/dominos/brand/logo-source.svg", import.meta.url), "utf8"), /fill="#0090e2"/);
});

test("the entry's own color wins; known restaurants keep the table; others fall back to slate", () => {
  assert.equal(brandCoverColor("chickfila"), "#DD0031");
  assert.equal(brandCoverColor("chickfila", "#123456"), "#123456");
  assert.equal(brandCoverColor("nowhere"), "#0F172A");
});
