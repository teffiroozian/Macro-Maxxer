import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {evaluateOrdering} from '../lib/ordering/evaluate.ts';
import {buildOrderingCartPayload} from '../lib/ordering/cart.ts';
import {presentOrderingGroups,builderSelectionChanges} from '../lib/ordering/builderInteractions.ts';
import {getOrderingStartingSummary,isBuilderPresentationGroup} from '../lib/ordering/presentation.ts';
import {deserializeCartItems,serializeCartItems} from '../lib/cart/persistence.ts';

const catalog=JSON.parse(await readFile('tests/fixtures/first-launch/staged-preview.json','utf8'));
const published=JSON.parse(await readFile('lib/restaurantImports/published.json','utf8'));
const cava=catalog.restaurants.find(r=>r.entry.id==='cava').menu;
const builders=cava.items.filter(item=>cava.experience.builderItemIds.includes(item.id));

test('published restaurants come from the staged catalog, without staging labels',()=>{
  // Published with npm run publish:restaurants (2026-12-10: all 14 staged, Burger King after its Mello Yello Zero fix).
  // Wingstop and Dave's Hot Chicken published 2026-12-11. Starbucks (re-import on the config engine) 2026-12-14. McDonald's (same) 2026-12-15.
  const awaiting=new Set([]);
  const staged=new Set(catalog.restaurants.map(r=>r.entry.id).filter(id=>!awaiting.has(id)));
  assert.ok(published.restaurants.every(r=>staged.has(r.entry.id)));
  assert.equal(published.restaurants.length,staged.size);
  for(const {entry} of published.restaurants)for(const value of Object.values(entry))if(typeof value==='string')assert.doesNotMatch(value,/staged|preview|not published|trial import/i,entry.id);
  assert.deepEqual(catalog.restaurants.map(r=>r.entry.id).sort(),['bk','canes','cava','daves-hot-chicken','dominos','fiveguys','habit','in-n-out','mcdonalds','mod','panda-express','panera','starbucks','subway','sweetgreen','tacobell','wendys','wingstop']);
});

test('every CAVA builder starts with a source-backed base and saves a restorable cart item',()=>{
  assert.equal(builders.length,5);
  for(const item of builders){
    assert.ok(getOrderingStartingSummary(item).nutrition,item.name);
    const plan=item.orderingPlan;
    let quantities={};
    const groups=()=>presentOrderingGroups(evaluateOrdering(plan,quantities).groups.filter(g=>isBuilderPresentationGroup(g.group)));
    for(const group of groups().filter(g=>g.group.min>0)){
      const current=groups().find(g=>g.path===group.path);
      quantities={...quantities,...builderSelectionChanges([current],current.options.find(o=>o.option.max!==0).path,true)};
    }
    const result=evaluateOrdering(plan,quantities);
    assert.ok(result.nutrition,item.name);
    const payload=buildOrderingCartPayload(item,plan,result.quantities,2);
    const cartItem={...payload,id:'x',restaurantId:'cava'};
    const [restored]=deserializeCartItems(serializeCartItems([cartItem]));
    assert.deepEqual(restored.selection.ordering,cartItem.selection.ordering,item.name);
    assert.deepEqual(restored.nutritionPerItem,result.nutrition);
  }
});

test('a second CAVA main splits both to half portions without changing standard row values',()=>{
  const bowl=builders.find(item=>item.name==='Grains Bowl'),plan=bowl.orderingPlan;
  const mains=q=>presentOrderingGroups(evaluateOrdering(plan,q).groups).find(g=>g.group.label==='Mains');
  const [a,b]=mains({}).options;
  let q=builderSelectionChanges([mains({})],a.path,true);
  q={...q,...builderSelectionChanges([mains(q)],b.path,true)};
  assert.deepEqual(mains(q).options.filter(o=>o.quantity).map(o=>o.quantity),[0.5,0.5]);
});

test('optional standalone sides, drinks and desserts stay out of the builder; kids meal keeps required ones',()=>{
  for(const item of builders){
    const labels=item.orderingPlan.groups.filter(isBuilderPresentationGroup).map(g=>g.label);
    if(item.name==='Kids Meal')assert.ok(labels.includes('Kids Drinks'));
    else assert.ok(!labels.some(l=>['Sides','Drinks','Desserts'].includes(l)),item.name);
  }
});
