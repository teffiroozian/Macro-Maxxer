#!/usr/bin/env python3
"""Build Starbucks drink customizations from Starbucks Canada's published 2016 numbers.

The US ordering data only publishes a panel per size for the default recipe.
Starbucks Canada's 2016 "Beverage Nutrition Master List" has an Add-Ons table
(syrup pump, sugar-free pump, mocha pump, whipped cream by size, drizzles,
espresso shot, matcha scoop) and every drink by size x milk x whip. Tef chose
(2026-12-10) to use these as Estimated numbers for the US menu.

Output: data/restaurants/starbucks/generated/customizations.json, merged into
the runtime menu by lib/restaurantBuilders/starbucks/generatedRuntimeAdapter.ts.

Rules
- Only parts Starbucks Canada printed a number for. Newer syrups (Brown Sugar,
  Pecan, ...), Classic, sauces other than mocha, foams, toppings: left out.
- Whipped cream and drizzles are 0 or 1 (free, so no price proof for Extra).
- Milk swaps only where the US default panel for that size is within 10 cal of
  the matching Canadian drink row (same recipe), using Canada's per-milk rows
  for that drink and size as the swap difference.
- Ice is ignored.

Run: python3 scripts/analyze/starbucks-customizations.py
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MENU = ROOT / "data/restaurants/starbucks/raw/menu.json"
GENERATED = ROOT / "data/restaurants/starbucks/generated/restaurant.json"
CANADA = ROOT / "data/restaurants/starbucks/estimates/canada-2016-beverage-nutrition.json"
OUT = ROOT / "data/restaurants/starbucks/generated/customizations.json"

SOURCE = "Starbucks Canada Beverage Nutrition Master List (2016), Add-Ons table"
NOTE = ("Estimated: Starbucks no longer publishes numbers for drink changes, so edits are worked out "
        "from Starbucks' own US drink panels and its Canadian add-on table.")


def macros(cal, protein, carbs, fat, **extra):
    n = {"calories": cal, "protein": protein, "carbs": carbs, "totalFat": fat}
    n.update(extra)
    return n


# Add-Ons rows (Canada 2016): cal, fat, sat, trans, chol, sodium, carbs, fiber, sugar, protein
SYRUP = macros(20, 0, 5, 0, satFat=0, sodium=0, fiber=0, sugars=5)
SF_SYRUP = macros(0, 0, 0, 0, satFat=0, sodium=5, fiber=0, sugars=0)
FLAVOURED_SYRUPS = {  # long-standing "Flavoured Syrup" flavours (Canada: "Vanilla Latte (Or Other Flavoured Latte)")
    111: "Vanilla Syrup", 91: "Caramel Syrup", 96: "Hazelnut Syrup", 93: "Cinnamon Dolce Syrup",
    100: "Peppermint Syrup", 102: "Raspberry Syrup",
}
SF_SYRUPS = {109: "Sugar-Free Vanilla Syrup", 1211: "Sugar-Free Caramel Syrup"}
MOCHA = macros(35, 1, 7, 0.5, satFat=0, sodium=0, fiber=1, sugars=5)
SHOT = macros(5, 0.4, 1, 0.1, satFat=0, sodium=0, fiber=0, sugars=0)
MATCHA = macros(25, 0.3, 6, 0.1, satFat=0, sodium=0, fiber=0, sugars=5)
CARAMEL_DRIZZLE = macros(15, 0, 2, 0, satFat=0.3, sodium=4, fiber=0, sugars=2)
MOCHA_DRIZZLE = macros(10, 0.2, 1, 0.5, satFat=0.1, sodium=0, fiber=0, sugars=1)
WHIP = {  # (temperature, size) -> Canada Sweetened Whipped Cream row
    ("hot", "Short"): macros(50, 0.3, 1, 5, satFat=3, sodium=5, fiber=0, sugars=1),
    ("hot", "Tall"): macros(60, 0.3, 2, 6, satFat=4, sodium=5, fiber=0, sugars=1),
    ("hot", "Grande"): macros(70, 0.4, 2, 7, satFat=4.5, sodium=5, fiber=0, sugars=2),
    ("hot", "Venti"): macros(70, 0.4, 2, 7, satFat=4.5, sodium=5, fiber=0, sugars=2),
    ("cold", "Tall"): macros(80, 0.4, 2, 8, satFat=5, sodium=10, fiber=0, sugars=2),
    ("cold", "Grande"): macros(110, 1, 3, 11, satFat=7, sodium=10, fiber=0, sugars=2),
    ("cold", "Venti"): macros(110, 1, 3, 11, satFat=7, sodium=10, fiber=0, sugars=2),
}
MILKS = {61: "Nonfat", 63: "2%", 67: "Whole", 64: "Soy", 1306: "Coconut"}
MILK_LABEL = {61: "Nonfat Milk", 63: "2% Milk", 67: "Whole Milk", 64: "Soymilk", 1306: "Coconutmilk"}
CA_NAME = {  # US name -> Canada 2016 name, when they differ
    "Chai Latte": "Chai Tea Latte", "Iced Chai Latte": "Iced Chai Tea Latte",
    "London Fog Latte": "London Fog Tea Latte", "Matcha Latte": "Green Tea Latte",
    "Iced Matcha Latte": "Iced Green Tea Latte",
    "Matcha Crème Frappuccino Blended Beverage": "Green Tea Crème Frappuccino Blended Beverage",
    "Strawberry Crème Frappuccino Blended Beverage": "Strawberries & Crème Frappuccino Blended Beverage",
}
GATE_CAL = 10

# US-derived parts (2026-12-10): Starbucks' own current US panels, by subtraction.
# Cold Brew + N vanilla pumps + one part. Vanilla is 20 cal a pump in the US too:
# Grande Vanilla Sweet Cream Cold Brew 110 - Cold Brew 5 - sweet cream 65
# (Vanilla Sweet Cream Nitro 70 - Nitro 5) = 40 = 2 pumps x 20.
US_COLD_BREW_PARTS = {
    2121866: ("Vanilla Sweet Cream", "Vanilla Sweet Cream Cold Brew", "Creamer"),
    2123906: ("Nondairy Vanilla Sweet Cream", "Nondairy Vanilla Sweet Cream Cold Brew", "Creamer"),
    2123557: ("Salted Caramel Cream Cold Foam", "Salted Caramel Cream Cold Brew", "Cold Foam"),
    2123643: ("Chocolate Cream Cold Foam", "Chocolate Cream Cold Brew", "Cold Foam"),
    40729: ("Orange Cream Cold Foam", "Orange Cream Cold Brew", "Cold Foam"),
    2123865: ("Nondairy Salted Caramel Cream Cold Foam", "Nondairy Salted Caramel Cream Cold Brew", "Cold Foam"),
    2123870: ("Nondairy Vanilla Sweet Cream Cold Foam", "Cold Brew with Nondairy Vanilla Sweet Cream Cold Foam", "Cold Foam"),
    2123868: ("Nondairy Chocolate Cream Cold Foam", "Nondairy Chocolate Cream Cold Brew", "Cold Foam"),
    28493: ("Vanilla Protein Cold Foam", "Vanilla Protein Cream Cold Brew", "Cold Foam"),
}
# Same pumps, same drink, same US panel as the hazelnut version (Iced Hazelnut / Brown Sugar /
# Horchata Oatmilk Shaken Espresso are equal at every size), so these pump like hazelnut.
SAME_AS_HAZELNUT = {2123422: "Brown Sugar Syrup", 27524: "Horchata Syrup"}
NUTR_KEYS = ["calories", "protein", "carbs", "totalFat", "satFat", "sodium", "fiber", "sugars"]
US_NOTE = "US panels by subtraction"


def clean(name):
    return re.sub(r"\s+", " ", re.sub(r"[®™]", "", name)).strip()


def nutr_diff(a, b):
    keys = ["calories", "protein", "carbs", "totalFat", "satFat", "sodium", "fiber", "sugars"]
    return {k: round((a.get(k) or 0) - (b.get(k) or 0), 2) for k in keys}


def flat_options(opts):
    for c in opts or []:
        for p in c.get("products", []):
            yield p["productNumber"]
        yield from flat_options(c.get("children"))


def canada_rows_for(item, size, recipe, ca_rows):
    us_name = clean(item["name"])
    rows = ca_rows.get((CA_NAME.get(us_name, us_name), size["name"]), [])
    has_whip = 125 in recipe and recipe[125].get("sizeCode") != "no"
    rows = [r for r in rows if r["whip"] in (("Whip" if has_whip else "No Whip"), "N/A")]
    return {r["milk"]: r for r in rows}


def milk_gate(item, product, variant_by_sku, ca_rows, report):
    """Milk swaps only when every size with a Canadian row matches the US default panel."""
    checked, failed = 0, []
    for size in product["sizes"]:
        variant = variant_by_sku.get(size["sku"])
        if not variant:
            continue
        recipe = {r["productOption"]["productNumber"]: r for r in size["recipe"]["default"]}
        default_milk = next((pn for pn in MILKS if pn in recipe), None)
        by_milk = canada_rows_for(item, size, recipe, ca_rows)
        if not default_milk or MILKS[default_milk] not in by_milk:
            continue
        checked += 1
        us, ca = variant["nutrition"]["calories"], by_milk[MILKS[default_milk]]["calories"]
        if abs(us - ca) > GATE_CAL:
            failed.append(f"{size['name']} US {us} vs Canada {ca:g}")
    if failed:
        report["milkSkipped"].append(f"{item['name']}: " + "; ".join(failed))
    return checked > 0 and not failed


def us_derived(menu, items_by_id):
    """Per-size US part values from Starbucks' current US panels (see US_COLD_BREW_PARTS)."""
    panel, recipe_of = {}, {}
    for resp in menu["responses"]:
        for p in resp["response"]["products"]:
            item = items_by_id.get(f"starbucks-{p['productNumber']}-{p['formCode'].lower()}")
            if not item:
                continue
            by_sku = {v["source"]["nutrition"]["sku"]: v for v in item.get("variants", [])}
            for size in p["sizes"]:
                v = by_sku.get(size["sku"])
                if v:
                    panel[(clean(item["name"]), size["name"])] = v["nutrition"]
                    recipe_of[(clean(item["name"]), size["name"])] = {
                        r["productOption"]["productNumber"]: r for r in (size.get("recipe") or {}).get("default") or []}
    out = {}
    for pn, (name, drink, _) in US_COLD_BREW_PARTS.items():
        for size in ("Tall", "Grande", "Venti", "Trenta"):
            a, base = panel.get((clean(drink), size)), panel.get(("Cold Brew", size))
            if not a or not base:
                continue
            pumps = recipe_of[(clean(drink), size)].get(111, {}).get("quantity", 0)
            n = {k: round((a.get(k) or 0) - (base.get(k) or 0) - pumps * (SYRUP.get(k) or 0), 2) for k in NUTR_KEYS}
            out.setdefault(pn, {})[size] = (n, f"{drink} {size} {a['calories']} - Cold Brew {base['calories']} - {pumps} vanilla pumps x 20")
    return out


def main():
    menu = json.loads(MENU.read_text())
    generated = json.loads(GENERATED.read_text())
    canada = json.loads(CANADA.read_text())["rows"]
    items_by_id = {i["id"]: i for i in generated["items"]}

    ca_rows = {}
    for r in canada:
        ca_rows.setdefault((clean(r["name"]), r["size"]), []).append(r)

    ingredients = {}

    def ingredient(iid, name, nutrition, max_q, category):
        ingredients.setdefault(iid, {
            "id": iid, "name": name, "categories": [category], "nutrition": nutrition,
            "maxQuantity": max_q, "defaultOrder": len(ingredients),
            "source": {"estimate": {"method": "canada-2016-official", "source": SOURCE}},
        })
        return iid

    derived = us_derived(menu, items_by_id)
    items_out = {}
    report = {"items": 0, "itemsWithMilk": 0, "milkSkipped": [], "parts": {}}

    for resp in menu["responses"]:
        for p in resp["response"]["products"]:
            item_id = f"starbucks-{p['productNumber']}-{p['formCode'].lower()}"
            item = items_by_id.get(item_id)
            if not item or item.get("servingType") != "drink" or p["formCode"] == "Packaged":
                continue
            options = set(flat_options(p.get("productOptions")))
            temp = "hot" if p["formCode"] == "Hot" else "cold"
            variant_by_sku = {v["source"]["nutrition"]["sku"]: v for v in item.get("variants", [])}
            milk_ok = milk_gate(item, p, variant_by_sku, ca_rows, report)
            by_variant, custom_by_variant = {}, {}
            for size in p["sizes"]:
                variant = variant_by_sku.get(size["sku"])
                if not variant:
                    continue
                recipe = {r["productOption"]["productNumber"]: r for r in size["recipe"]["default"]}
                entries, groups = [], []

                def group(name, ids):
                    if ids:
                        groups.append({"name": name, "id": f"starbucks-edits-{name.lower().replace(' ', '-')}",
                                       "ingredients": ids, "allowNone": True})

                # Milk: swap differences from Canada's rows for the same drink and size.
                default_milk = next((pn for pn in MILKS if pn in recipe), None)
                us_name = clean(item["name"])
                rows = ca_rows.get((CA_NAME.get(us_name, us_name), size["name"]), [])
                has_whip = 125 in recipe and recipe[125].get("sizeCode") != "no"
                rows = [r for r in rows if r["whip"] in (("Whip" if has_whip else "No Whip"), "N/A")]
                by_milk = {r["milk"]: r for r in rows}
                milk_ids = []
                if milk_ok and default_milk and MILKS[default_milk] in by_milk:
                    base = by_milk[MILKS[default_milk]]
                    if True:
                        for pn, ca_milk in MILKS.items():
                            if pn not in options or ca_milk not in by_milk:
                                continue
                            delta = nutr_diff(by_milk[ca_milk], base) if pn != default_milk else nutr_diff(base, base)
                            iid = ingredient(f"starbucks-milk-{variant['id']}-{pn}", MILK_LABEL[pn], delta, 1, "Milk")
                            milk_ids.append(iid)
                            if pn == default_milk:
                                entries.append(f"{iid}:1")
                if len(milk_ids) > 1:
                    groups.append({"name": "Milk", "id": "starbucks-edits-milk", "ingredients": milk_ids, "allowNone": False})
                else:
                    entries = [e for e in entries if not e.startswith("starbucks-milk-")]

                # Espresso shots
                if 82 in options or 82 in recipe:
                    iid = ingredient("starbucks-espresso-shot", "Espresso Shots", SHOT, 12, "Espresso")
                    if recipe.get(82, {}).get("quantity"):
                        entries.append(f"{iid}:{recipe[82]['quantity']}")
                    group("Espresso", [iid])

                # Syrups and mocha
                syrup_ids = []
                for pn, name in {**FLAVOURED_SYRUPS, **SF_SYRUPS, **SAME_AS_HAZELNUT}.items():
                    if pn in options or pn in recipe:
                        iid = ingredient(f"starbucks-syrup-{pn}", name, SF_SYRUP if pn in SF_SYRUPS else SYRUP, 12, "Syrups")
                        syrup_ids.append(iid)
                        if recipe.get(pn, {}).get("quantity"):
                            entries.append(f"{iid}:{recipe[pn]['quantity']}")
                group("Syrups", syrup_ids)
                if 650 in options or 650 in recipe:
                    iid = ingredient("starbucks-mocha-sauce", "Mocha Sauce", MOCHA, 12, "Sauces")
                    if recipe.get(650, {}).get("quantity"):
                        entries.append(f"{iid}:{recipe[650]['quantity']}")
                    group("Sauces", [iid])
                if 47 in options or 47 in recipe:
                    iid = ingredient("starbucks-matcha-powder", "Matcha Powder", MATCHA, 12, "Matcha")
                    if recipe.get(47, {}).get("quantity"):
                        entries.append(f"{iid}:{recipe[47]['quantity']}")
                    group("Matcha", [iid])

                # Toppings: whipped cream by size and temperature, drizzles
                topping_ids = []
                whip = WHIP.get((temp, size["name"]))
                if whip and (125 in options or 125 in recipe):
                    iid = ingredient(f"starbucks-whip-{temp}-{size['name'].lower()}", "Whipped Cream", whip, 1, "Toppings")
                    topping_ids.append(iid)
                    if has_whip:
                        entries.append(f"{iid}:1")
                for pn, name, n in ((126, "Caramel Drizzle", CARAMEL_DRIZZLE), (127, "Mocha Drizzle", MOCHA_DRIZZLE)):
                    if pn in options or pn in recipe:
                        iid = ingredient(f"starbucks-drizzle-{pn}", name, n, 1, "Toppings")
                        topping_ids.append(iid)
                        if pn in recipe and recipe[pn].get("sizeCode") != "no":
                            entries.append(f"{iid}:1")
                group("Toppings", topping_ids)

                # Sweet cream splashes and cold foams (US-derived, by size; iced drinks only)
                for tab in ("Creamer", "Cold Foam"):
                    ids = []
                    for pn, (name, _drink, kind) in US_COLD_BREW_PARTS.items():
                        if kind != tab or temp != "cold" or not (pn in options or pn in recipe):
                            continue
                        value = derived.get(pn, {}).get(size["name"])
                        if not value:
                            continue
                        iid = f"starbucks-us-{pn}-{size['name'].lower()}"
                        if iid not in ingredients:
                            ingredient(iid, name, value[0], 1, tab)
                            ingredients[iid]["source"]["estimate"] = {"method": "us-panels-by-subtraction", "source": value[1]}
                        ids.append(iid)
                        if pn in recipe and recipe[pn].get("sizeCode") != "no":
                            entries.append(f"{iid}:1")
                    group(tab, ids)

                if groups:
                    by_variant[variant["id"]] = entries
                    custom_by_variant[variant["id"]] = {"ingredientCategories": groups}
            if custom_by_variant:
                default_vid = item.get("defaultVariantId")
                items_out[item_id] = {
                    "ingredients": by_variant.get(default_vid, next(iter(by_variant.values()))),
                    "ingredientsByVariantId": by_variant,
                    "customization": custom_by_variant.get(default_vid, next(iter(custom_by_variant.values()))),
                    "customizationByVariantId": custom_by_variant,
                    "estimate": {"whenEdited": True, "note": NOTE},
                }
                report["items"] += 1
                if any(g["name"] == "Milk" for c in custom_by_variant.values() for g in c["ingredientCategories"]):
                    report["itemsWithMilk"] += 1

    for ing in ingredients.values():
        # Per-size records (milk swaps, whipped cream by size) stay out of the restaurant-wide Ingredients view.
        if ing["id"].startswith(("starbucks-milk-", "starbucks-whip-", "starbucks-us-")):
            ing["hideFromIngredientView"] = True
        report["parts"][ing["name"]] = report["parts"].get(ing["name"], 0) + 1
    rules = {g: {"maxQuantity": 1 if g == "starbucks-edits-milk" else 12, "allowNone": g != "starbucks-edits-milk"}
             for g in ("starbucks-edits-milk", "starbucks-edits-espresso", "starbucks-edits-syrups",
                       "starbucks-edits-sauces", "starbucks-edits-matcha", "starbucks-edits-toppings",
                       "starbucks-edits-creamer", "starbucks-edits-cold-foam")}
    OUT.write_text(json.dumps({
        "source": SOURCE, "decision": "Tef 2026-12-10: use Canada's official add-on numbers for US drinks, marked Estimated.",
        "ingredients": list(ingredients.values()), "items": items_out, "categoryRules": rules,
    }, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(json.dumps({**report, "milkSkipped": len(report["milkSkipped"]), "ingredientRecords": len(ingredients)}, indent=1))
    (ROOT / "data/restaurants/starbucks/generated/customizations-report.json").write_text(json.dumps(report, indent=1, ensure_ascii=False) + "\n")


if __name__ == "__main__":
    main()
