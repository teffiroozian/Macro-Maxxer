import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { applyBrand, brandErrors, tile } from "../scripts/pipeline/trial/brand.mjs";

// Every restaurant the trial import engine stages must carry a logo and cover color.
const ENGINE = ["tacobell", "wendys", "bk", "canes", "fiveguys", "dominos"];

test("each engine import has a complete brand section, saved logo and recorded mark", () => {
  for (const id of ENGINE) assert.deepEqual(brandErrors(id), [], id);
});

test("staging puts the logo and cover color on the entry", () => {
  const staged = applyBrand({ entry: { id: "dominos", logo: "/logo.svg", cover: "" }, menu: {} });
  assert.equal(staged.entry.logo, "/restaurants/dominos/brand/logo.svg");
  assert.equal(staged.entry.coverColor, "#0090E2");
});

test("staging stops when a restaurant has no brand section", () => {
  assert.throws(() => applyBrand({ entry: { id: "no-such-restaurant" }, menu: {} }), /Brand check failed[\s\S]*no "brand" section/);
});

test("the tile keeps the mark unchanged on the 400 x 400 white square", () => {
  const svg = tile(Buffer.from('<svg width="10" height="20" viewBox="0 0 10 20" fill="none"><title>x</title><path d="M0 0H10V20Z" fill="#123456"/></svg>'), "svg");
  assert.match(svg, /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="#fff"\/>/);
  assert.match(svg, /<svg x="40" y="40" width="320" height="320" viewBox="0 0 10 20" fill="none"><path d="M0 0H10V20Z" fill="#123456"\/><\/svg><\/svg>/);
  assert.equal(readFileSync("public/restaurants/dominos/brand/logo.svg", "utf8"), tile(readFileSync("public/restaurants/dominos/brand/logo-source.svg"), "svg"));
});
