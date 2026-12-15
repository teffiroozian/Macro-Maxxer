// Refreshes Panera's evidence in the monthly check's work folder: the same requests its own site makes (recorded in
// capture-panera.mjs), from a headless page on panerabread.com. Every detail page has a content hash, so only pages whose
// hash moved are read again; part lists are read again only when Panera's customization version moved. One request a second.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { assertNoChallenge, Blocked, bytes, withBrowser } from "../lib.mjs";
const B = "https://www-api.panerabread.com/www-api/public/menu/", CATER = "https://catering.panerabread.com/foundation-api/public";
export async function refresh(work) {
  const dir = join(work, "data/restaurants/staging/panera/evidence"), file = join(dir, "ordering-500000.json"), caterFile = join(dir, "catering-500000.json");
  const o = JSON.parse(readFileSync(file, "utf8")), c = JSON.parse(readFileSync(caterFile, "utf8")), notes = [];
  await withBrowser(async page => {
    const open = async url => { const r = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 }); if (r && r.status() >= 400) throw new Blocked(`HTTP ${r.status()} on ${url}`); await assertNoChallenge(page); await page.waitForTimeout(2000); };
    const get = async url => {
      for (let i = 0; ; i++) {
        await page.waitForTimeout(1100);
        const r = await page.evaluate(async u => { try { const r = await fetch(u); return r.ok ? { data: await r.json() } : { status: r.status }; } catch (e) { return { status: e.message }; } }, url);
        if (r.data) return r.data;
        if (i >= 2) throw new Blocked(`${r.status} on ${url}`);
      }
    };
    await open("https://www.panerabread.com/en-us/menu.html");
    const versions = await get("https://mobile-adapter.cloud.panerabread.com/www-api/public/menu/v2/versions/500000"), V = versions.versions, was = o.versions.versions;
    o.cats = await get(`${B}categories/500000/version/${V.mnavCategory}/${V.mnavCategorySchedule}/${V.productCombo}/en-US`);
    // App Clips categories repeat products from the normal ones for the phone app; kept only if one holds something new.
    const dict = o.cats.categoryDict, clips = Object.keys(dict).filter(k => /App Clips/i.test(dict[k].name));
    const normal = new Set(Object.keys(dict).filter(k => !clips.includes(k)).flatMap(k => dict[k].placards ?? []));
    if (clips.every(k => (dict[k].placards ?? []).every(p => normal.has(p)))) for (const k of clips) delete dict[k];
    o.placards = await get(`${B}placards/500000/version/${V.mnavPlacard}/${V.mnavPlacardSchedule}/en-US`);
    const hashes = await get(`${B}placard/hashes/v2/500000/version/${V.menuPDP}/en-US`);
    const ids = Object.keys(o.placards.placards), moved = ids.filter(id => hashes.placardHashes[id] && (hashes.placardHashes[id] !== o.hashes.placardHashes[id] || !o.pdp[id]));
    const pdp = {};
    for (const id of ids) if (!moved.includes(id) && o.pdp[id]) pdp[id] = o.pdp[id];
    for (const id of moved) pdp[id] = await get(`${B}placard/hash/${hashes.placardHashes[id]}`);
    // The hash is trusted for the rest: prove it on three unchanged pages.
    for (const id of ids.filter(id => !moved.includes(id) && o.pdp[id]).filter((_, i, a) => i % Math.ceil(a.length / 3) === 0)) {
      const again = await get(`${B}placard/hash/${hashes.placardHashes[id]}`);
      const cal = x => JSON.stringify((x.optSets ?? []).map(s => [s.itemId, (s.nutrients ?? []).map(n => [n.name, n.value])]));
      if (cal(again) !== cal(o.pdp[id])) throw new Error(`Panera's page hash for ${id} did not move but its numbers did`);
    }
    const custom = Object.values(pdp).filter(p => p.isCustomizable).flatMap(p => (p.optSets ?? []).map(s => String(s.itemId)));
    const need = custom.filter(id => V.productCustomization !== was.productCustomization || !o.customizations[id]);
    for (const id of new Set(need)) o.customizations[id] = await get(`${B}customizations/500000/version/${V.productCustomization}/${id}/${V.i18nPhraseCatalog}`);
    Object.assign(o, { versions, hashes, pdp, retrievedAt: new Date().toISOString() });
    notes.push(`${ids.length} products read live, ${moved.length} detail pages had changed, ${new Set(need).size} part lists read again`);
    try {
      await open("https://catering.panerabread.com/");
      const { versionInfo } = await get(`${CATER}/menu/aggregate-version/500000/${new Date().toISOString().slice(0, 10)}?busUnit=cater`);
      const pl = await get(`${CATER}/cafe/500000/menu/version/${versionInfo.products}/placards?busUnit=cater`), n = pl.placards?.length;
      if (!n) throw new Error("no placards");
      c.pl = pl; c.retrievedAt = new Date().toISOString(); writeFileSync(caterFile, JSON.stringify(c));
    } catch (e) { notes.push(`catering numbers are from ${c.retrievedAt.slice(0, 10)} (not read live: ${e.message.slice(0, 120)})`); }
  });
  writeFileSync(file, JSON.stringify(o));
  writeFileSync(join(dir, "nutrition.pdf"), (await bytes("https://www.panerabread.com/content/dam/panerabread/documents/c10-26-nutrition-guide.pdf")).buf);
  return notes;
}
