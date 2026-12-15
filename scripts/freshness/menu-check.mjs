// Weekly menu check: lists every restaurant's current menu item names and fingerprints its nutrition PDFs, then
// reports what is new, gone or changed since the last run. It does not re-import nutrition and touches no menu data,
// import configs, evidence files or staging output: it only writes under data/freshness/.
//
// Usage: npm run freshness:menu [-- --only <id>[,<id>...]] [-- --no-pdf] [-- --vs-app]
//   --vs-app also writes data/freshness/reports/app-vs-live-<date>.md (see vs-app.mjs)
//   data/freshness/snapshots/<id>.json   last good item list, PDF hashes and the PDF links on each linkedFrom page
//   data/freshness/reports/<date>.md     one line per restaurant: unchanged / +N new / −N removed / PDF changed / blocked
//   data/freshness/sources.json          where each restaurant's list comes from, and how the last run went
// One restaurant at a time, ~1 request per second per site, one headless browser at a time. A site that refuses
// (403, captcha, HTTP/2 reset) is recorded as blocked with the reason; its previous snapshot is kept. Always exits 0.
import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Blocked, bytes, cleanNames, pdfLinks, request } from "./lib.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "../..");
const OUT = join(ROOT, "data/freshness");
const ORDER = ["in-n-out", "cava", "wendys", "tacobell", "bk", "canes", "fiveguys", "dominos", "panda-express", "subway",
  "habit", "mod", "panera", "sweetgreen", "wingstop", "daves-hot-chicken", "chick-fil-a", "chipotle", "mcdonalds", "starbucks"];

const args = process.argv.slice(2);
const onlyArg = args.includes("--only") ? args[args.indexOf("--only") + 1] : null;
const only = onlyArg ? onlyArg.split(",").map(s => s.trim()) : null;
const skipPdf = args.includes("--no-pdf");

const readJson = async (p, fallback) => { try { return JSON.parse(await readFile(p, "utf8")); } catch { return fallback; } };
const sha256 = buf => createHash("sha256").update(buf).digest("hex");
const today = new Date().toISOString().slice(0, 10);
const reason = e => (e instanceof Blocked ? e.message : `error: ${e.message}`).replace(/\s+/g, " ").slice(0, 200);

async function checkRestaurant(src, prev) {
  const started = Date.now();
  const snap = { id: src.id, name: src.name, checkedAt: new Date().toISOString(), status: "ok", reason: null, items: [], pdfs: [], linkedFrom: [] };

  try {
    snap.items = cleanNames(await src.items());
    if (snap.items.length === 0) throw new Error("extractor returned no items");
  } catch (e) {
    snap.status = e instanceof Blocked ? "blocked" : "error";
    snap.reason = reason(e);
    snap.items = prev?.items ?? [];   // keep last good list
  }

  if (!skipPdf) {
    for (const pdf of src.pdfs ?? []) {
      const entry = { url: pdf.url, linkedFrom: pdf.linkedFrom ?? null };
      try {
        const { buf, lastModified } = await bytes(pdf.url);
        Object.assign(entry, { sha256: sha256(buf), bytes: buf.length, lastModified });
      } catch (e) {
        const old = prev?.pdfs?.find(p => p.url === pdf.url);
        Object.assign(entry, { error: reason(e), sha256: old?.sha256 ?? null, bytes: old?.bytes ?? null, lastModified: old?.lastModified ?? null });
      }
      snap.pdfs.push(entry);
    }
    const pages = [...new Set((src.pdfs ?? []).map(p => p.linkedFrom).filter(Boolean))];
    for (const url of pages) {
      try {
        const extra = (src.pdfs ?? []).find(p => p.linkedFrom === url && p.linkPattern)?.linkPattern;
        const res = await request(url);
        let links;
        if (/pdf/i.test(res.headers.get("content-type") ?? "")) { await res.arrayBuffer(); links = [res.url]; }   // the page redirects straight to its PDF
        else {
          const body = await res.text();
          if (!res.ok) throw new Blocked(`HTTP ${res.status}`);
          links = pdfLinks(body, url, extra);
        }
        snap.linkedFrom.push({ url, pdfLinks: links });
      } catch (e) {
        const old = prev?.linkedFrom?.find(p => p.url === url);
        snap.linkedFrom.push({ url, error: reason(e), pdfLinks: old?.pdfLinks ?? [] });
      }
    }
  } else if (prev) {
    snap.pdfs = prev.pdfs ?? []; snap.linkedFrom = prev.linkedFrom ?? [];
  }
  snap.seconds = Math.round((Date.now() - started) / 100) / 10;
  return snap;
}

function reportLine(src, snap, prev) {
  const parts = [];
  const list = names => names.length > 12 ? `${names.slice(0, 12).join(", ")}, … (+${names.length - 12} more)` : names.join(", ");
  if (snap.status !== "ok") parts.push(`**${snap.status}** (${snap.reason})`);
  if (!prev) {
    if (snap.status === "ok") parts.push(`baseline: ${snap.items.length} items`);
  } else if (snap.status === "ok") {
    const before = new Set(prev.items.map(s => s.toLowerCase()));
    const now = new Set(snap.items.map(s => s.toLowerCase()));
    const added = snap.items.filter(s => !before.has(s.toLowerCase()));
    const removed = prev.items.filter(s => !now.has(s.toLowerCase()));
    if (added.length) parts.push(`+${added.length} new (${list(added)})`);
    if (removed.length) parts.push(`−${removed.length} removed (${list(removed)})`);
  }
  for (const p of snap.pdfs) {
    const old = prev?.pdfs?.find(o => o.url === p.url);
    if (p.error) parts.push(`PDF unreadable (${p.error}): ${p.url}`);
    else if (old?.sha256 && old.sha256 !== p.sha256) parts.push(`PDF changed: ${p.url}`);
  }
  for (const l of snap.linkedFrom) {
    const old = prev?.linkedFrom?.find(o => o.url === l.url);
    if (l.error) parts.push(`PDF page unreadable (${l.error}): ${l.url}`);
    else if (old && !old.error) {
      const added = l.pdfLinks.filter(h => !old.pdfLinks.includes(h));
      if (added.length) parts.push(`new PDF link on ${l.url}: ${added.join(", ")}`);
    }
  }
  if (parts.length === 0) parts.push("unchanged");
  return `- **${src.name}** (${src.id}, ${snap.items.length} items): ${parts.join("; ")}`;
}

async function main() {
  const t0 = Date.now();
  const files = (await readdir(join(HERE, "sources"))).filter(f => f.endsWith(".mjs"));
  const sources = new Map();
  for (const f of files) { const m = (await import(join(HERE, "sources", f))).default; sources.set(m.id, m); }
  const ids = (only ?? ORDER).filter(id => { if (!sources.has(id)) { console.warn(`no source for ${id}`); return false; } return true; });

  await mkdir(join(OUT, "snapshots"), { recursive: true });
  await mkdir(join(OUT, "reports"), { recursive: true });
  const sourcesPath = join(OUT, "sources.json");
  const registry = await readJson(sourcesPath, { restaurants: {} });
  const lines = new Map();
  // A refusal (captcha, 403) is final. A timeout, a 5xx or an empty page is tried once more at the end of the run.
  const passing = snap => snap.status !== "ok" && !/captcha|human check|block page|Access Denied|HTTP 4\d\d/i.test(snap.reason ?? "");
  const queue = [...ids], retry = new Set();

  for (let i = 0; i < queue.length; i++) {
    const id = queue[i];
    if (i === ids.length) { console.log(`retrying ${retry.size} in a minute`); await new Promise(r => setTimeout(r, 60000)); }
    const src = sources.get(id);
    const snapPath = join(OUT, "snapshots", `${id}.json`);
    const prev = await readJson(snapPath, null);
    process.stdout.write(`${id.padEnd(18)} `);
    const snap = await checkRestaurant(src, prev);
    if (passing(snap) && !retry.has(id)) { retry.add(id); queue.push(id); console.log(`${snap.status}: ${snap.reason}; will retry`); continue; }
    const line = reportLine(src, snap, prev);
    console.log(`${snap.status.padEnd(7)} ${String(snap.items.length).padStart(4)} items  ${snap.pdfs.length} pdf  ${snap.seconds}s${snap.reason ? `  ${snap.reason}` : ""}`);
    lines.set(id, line);
    // Keep a blocked restaurant's old list and its last good check time.
    if (snap.status !== "ok" && prev) snap.lastOkAt = prev.status === "ok" ? prev.checkedAt : prev.lastOkAt ?? null;
    await writeFile(snapPath, JSON.stringify(snap, null, 2) + "\n");
    registry.restaurants[id] = {
      name: src.name,
      menu: src.menu,
      pdfs: (src.pdfs ?? []).map(p => ({ url: p.url, linkedFrom: p.linkedFrom ?? null, ...(p.linkPattern ? { linkPattern: p.linkPattern } : {}) })),
      status: snap.status === "ok" ? "ok" : "blocked",
      reason: snap.reason,
      itemCount: snap.items.length,
      lastCheckedAt: snap.checkedAt,
    };
  }

  const reportLines = ids.map(id => lines.get(id)).join("\n");
  const ordered = Object.fromEntries(ORDER.filter(id => registry.restaurants[id]).map(id => [id, registry.restaurants[id]]));
  await writeFile(sourcesPath, JSON.stringify({ about: "Where the weekly menu check (npm run freshness:menu) reads each restaurant's current item list, and its nutrition PDFs. Written by scripts/freshness/menu-check.mjs.", restaurants: ordered }, null, 2) + "\n");

  const secs = Math.round((Date.now() - t0) / 1000);
  const reportPath = join(OUT, "reports", `${today}.md`);
  const header = `# Menu check ${today}\n\nRun ${new Date().toISOString()}${only ? ` (only ${only.join(", ")})` : ""}, ${secs}s. Names only: nutrition is not re-imported.\n\n`;
  let existing = await readFile(reportPath, "utf8").catch(() => null);
  if (existing && only) {
    // A partial rerun replaces those restaurants' lines in today's report.
    const keep = existing.split("\n").filter(l => !ids.some(id => l.includes(`(${id}, `)));
    existing = keep.join("\n").replace(/\n+$/, "\n");
    await writeFile(reportPath, existing + reportLines + "\n");
  } else {
    await writeFile(reportPath, header + reportLines + "\n");
  }
  console.log(`\n${ids.length} restaurants in ${secs}s. Report: ${reportPath}`);
  if (args.includes("--vs-app")) {
    const { vsApp } = await import("./vs-app.mjs");
    console.log(`App vs live: ${vsApp().path}`);
  }
}

main().catch(e => { console.error(e); process.exit(0); });
