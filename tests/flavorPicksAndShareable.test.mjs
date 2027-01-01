import test from "node:test";
import assert from "node:assert/strict";

const { getImportedRestaurant } = await import("../lib/restaurantImports/catalog.ts");
const { getPrimaryMenuCategory } = await import("../lib/menuSections/memberships.ts");
const { isGroupSizeItem } = await import("../lib/menuSections/sectionRoles.ts");
const {
  bundleNeedsPicks, bundlePickPrompt, cleanSlotLabel, defaultBundleSelection, isKindLimitReached, slotKindLimit, stepCount,
} = await import("../lib/bundles.ts");

const wingstop = getImportedRestaurant("wingstop").menu;
const byName = (name) => wingstop.items.find((item) => item.name === name);

test("13+ pieces are group size; 12-count and 10-piece orders are not", () => {
  assert.equal(isGroupSizeItem("20 Boneless Wings"), true);
  assert.equal(isGroupSizeItem("15 Crispy Tenders"), true);
  assert.equal(isGroupSizeItem("12 ct Nuggets"), false);
  assert.equal(isGroupSizeItem("10 Boneless Wings"), false);
});

test("Wingstop's 15 and 20 piece orders leave the menu as group food", () => {
  for (const name of ["20 Boneless Wings", "15 Classic Wings", "20 Crispy Tenders"]) {
    assert.equal(byName(name).sourceOnly, true, name);
  }
  assert.ok(!byName("10 Boneless Wings").sourceOnly);
  assert.equal(getPrimaryMenuCategory(byName("10 Boneless Wings")), "wings by the piece");
});

test("flavor limits come from the label and are enforced, the text is not shown", () => {
  const combo = byName("6 pc Boneless Combo");
  const slot = combo.bundle.slots[0];
  assert.equal(slotKindLimit(slot), 2);
  assert.equal(cleanSlotLabel(slot.label), "Wings");
  let selection = defaultBundleSelection(combo.bundle.slots, { startEmpty: true });
  assert.deepEqual(selection[slot.id], {});
  const [a, b, c] = slot.options.map((o) => o.itemId);
  selection = stepCount(selection, slot, a, 1);
  selection = stepCount(selection, slot, b, 1);
  assert.equal(isKindLimitReached(selection, slot), true);
  assert.equal(stepCount(selection, slot, c, 1), selection);
  assert.equal(stepCount(selection, slot, a, 1)[slot.id][a], 2);
});

test("flavor bundles open instead of quick-adding; group defaults count for the card", () => {
  assert.equal(bundleNeedsPicks(byName("6 pc Boneless Combo")), true);
  assert.equal(bundlePickPrompt(byName("3 pc Crispy Tender Combo")), null);
});
