// Compacts Taco Bell's Nutritionix calculator init JSON (calculatorInitUrl on
// nutritionix.com/taco-bell/nutrition-calculator/premium) into nutrition-calculator.json's shape:
// ingredients ("mods") per 100 g, items with their default recipe in grams, groups and templates.
const NUTRIENTS = ["calories", "total_fat", "saturated_fat", "trans_fat", "cholesterol", "sodium", "total_carb", "fibers", "sugars", "added_sugars", "protein"];
const map = (o, f) => Object.fromEntries(Object.entries(o ?? {}).map(([k, v]) => [k, f(v, k)]));
export function compactCalculator(init) {
  const c = init.calculator ?? init;
  const values = (r) => NUTRIENTS.map(k => r[k]);
  return {
    nutrients: NUTRIENTS,
    mods: map(c.ingredients, r => ({ n: r.name, v: values(r), q: r.serving_unit_quantity, u: r.serving_unit_name, w: r.serving_weight })),
    items: map(c.items, r => ({ n: r.name, t: r.template_id, c: r.category_id, v: values(r), q: r.serving_unit_quantity, u: r.serving_unit_name, w: r.serving_weight })),
    itemDefaultModifiers: map(c.itemDefaultIngredients, m => map(m, d => [d.quantity, d.serving_size, d.serving_weight_grams, d.group_order, null])),
    itemModifiers: map(c.itemIngredients, l => l.map(x => x.ingredient_id)),
    groups: map(c.groups, g => ({ n: g.name, ms: g.multiple_select, p: Object.values(g.portions ?? {}).map(p => [p.name, p.multiplier]), keys: Object.keys(g) })),
    templateGroups: c.templateGroups,
    templateGroupMultipliers: c.templateGroupMultipliers,
    categories: c.categories,
    categoryItems: c.categoryItems,
  };
}
