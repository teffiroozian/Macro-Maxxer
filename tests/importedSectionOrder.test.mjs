import test from "node:test";
import assert from "node:assert/strict";

// The staged catalog is only loaded in the staged preview, so this file runs as one.
process.env.NEXT_PUBLIC_IMPORT_ACCEPTANCE_PREVIEW = "staged";

test("an imported restaurant's sections follow the order its import config gives (Wendy's: Hamburgers first)", async () => {
  const { browseOrder } = await import("../lib/native/restaurantMenu.ts");
  const ids = ["salads", "kids' meals", "bakery", "hamburgers", "tenders", "chicken & nuggets", "drinks"];
  assert.deepEqual(browseOrder({ restaurantId: "wendys", allIds: ids }), ["hamburgers", "chicken & nuggets", "tenders", "salads", "bakery", "drinks", "kids' meals"]);
});
