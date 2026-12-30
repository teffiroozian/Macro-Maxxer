import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import test from "node:test";

// Switching a size in the order must keep an approved photo, never the restaurant's own web photo.
test("order rows use approved photos in the app", () => {
  const script = `
    import { getCartRestaurantMenu } from "@/lib/cart/cartItemLookup";
    const remote = [];
    for (const id of ["chickfila", "mcdonalds", "starbucks"]) for (const item of getCartRestaurantMenu(id).items) {
      if (!item.image?.startsWith("/restaurants/")) continue;
      for (const variant of item.variants ?? []) if (/^https?:/.test(variant.image ?? "")) remote.push(id + " " + item.name + " " + variant.label);
    }
    const nuggets = getCartRestaurantMenu("chickfila").items.find((item) => item.name === "Grilled Nuggets");
    console.log(JSON.stringify({ remote, nuggets: nuggets.image }));
  `;
  const out = execFileSync("npx", ["tsx", "--input-type=module", "-e", script], { encoding: "utf8", env: { ...process.env, NEXT_PUBLIC_CAPACITOR_BUILD: "1" } });
  const { remote, nuggets } = JSON.parse(out.trim().split("\n").at(-1));
  assert.match(nuggets, /^\/restaurants\//);
  assert.deepEqual(remote, []);
});
