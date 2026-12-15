import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
// Shared helpers for the weekly menu check (scripts/freshness/menu-check.mjs).
// Plain HTTP with a per-site pace (one request per ~1.1 s), a "blocked" error for refusals, and one headless browser
// at a time for the sites that only answer a real browser. Nothing here solves a captcha or hides automation.

export const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

export class Blocked extends Error {
  constructor(reason) { super(reason); this.name = "Blocked"; }
}

const lastHit = new Map();
async function pace(url) {
  const host = new URL(url).host;
  const wait = (lastHit.get(host) ?? 0) + 1100 - Date.now();
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
  lastHit.set(host, Date.now());
}

const CHALLENGE = [
  [/<title>Just a moment\.\.\.<\/title>|cf-chl|challenges\.cloudflare\.com/i, "Cloudflare human check"],
  [/captcha-delivery\.com|datadome/i, "DataDome captcha"],
  [/Access Denied[\s\S]{0,400}Reference #|errors\.edgesuite\.net/i, "Akamai Access Denied"],
  [/Incapsula incident|Request unsuccessful\. Incapsula/i, "Imperva human check"],
  [/cloudflare-error-page|Error code: \w+[\s\S]{0,200}IP Address/i, "Cloudflare block page"],
];

function challengeIn(body) {
  for (const [re, why] of CHALLENGE) if (re.test(body)) return why;
  return null;
}

export async function request(url, { headers = {}, method = "GET", body, timeout = 45000 } = {}) {
  await pace(url);
  let res;
  try {
    res = await fetch(url, { method, body, redirect: "follow", signal: AbortSignal.timeout(timeout),
      headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8", "Accept-Language": "en-US,en;q=0.9", ...headers } });
  } catch (e) {
    const code = e.cause?.code || e.name;
    throw new Blocked(`network error ${code}${e.cause?.message ? ` (${e.cause.message})` : ""}`);
  }
  return res;
}

export async function text(url, opts) {
  const res = await request(url, opts);
  const body = await res.text();
  const ch = !res.ok || body.length < 50000 ? challengeIn(body) : null;   // a full page that merely loads a bot script is fine
  if (ch) throw new Blocked(`HTTP ${res.status}: ${ch}`);
  if (!res.ok) throw new Blocked(`HTTP ${res.status} ${res.statusText}`.trim());
  return body;
}

export async function json(url, opts) {
  const body = await text(url, opts);
  try { return JSON.parse(body); } catch { throw new Error(`not JSON from ${url}: ${body.slice(0, 120)}`); }
}

export async function bytes(url, opts) {
  const res = await request(url, opts);
  if (!res.ok) throw new Blocked(`HTTP ${res.status} ${res.statusText}`.trim());
  const buf = Buffer.from(await res.arrayBuffer());
  if (!buf.subarray(0, 5).toString().startsWith("%PDF")) {
    const ch = challengeIn(buf.toString("utf8"));
    throw new Blocked(ch ? `HTTP ${res.status}: ${ch}` : `not a PDF (content-type ${res.headers.get("content-type")})`);
  }
  return { buf, lastModified: res.headers.get("last-modified"), finalUrl: res.url };
}

export function headlessShell() {
  const base = join(homedir(), "Library/Caches/ms-playwright");
  const dirs = existsSync(base) ? readdirSync(base).filter(d => d.startsWith("chromium_headless_shell-")).sort((a, b) => +b.split("-")[1] - +a.split("-")[1]) : [];
  for (const d of dirs) for (const sub of readdirSync(join(base, d))) {
    const exe = join(base, d, sub, "chrome-headless-shell");
    if (existsSync(exe)) return exe;
  }
  throw new Error("no Playwright headless shell under ~/Library/Caches/ms-playwright");
}

// One headless browser at a time; closed as soon as the extractor is done.
export async function withBrowser(fn) {
  const { chromium } = await import("playwright");
  // Playwright's own downloaded headless shell, not the installed Google Chrome: launching the Chrome app from a
  // background job made macOS warn that "node" tried to modify apps (Chrome's updater touching its bundle).
  const browser = await chromium.launch({ headless: true, executablePath: headlessShell() });
  try {
    const context = await browser.newContext({ userAgent: UA, locale: "en-US", viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    return await fn(page);
  } finally {
    await browser.close();
  }
}

// Fail on a human check in a browser page too.
export async function assertNoChallenge(page) {
  const html = await page.content();
  const ch = challengeIn(html);
  if (ch) throw new Blocked(ch);
}

export const decode = s => s
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;|&rsquo;|&lsquo;/g, "'")
  .replace(/&reg;/g, "®").replace(/&trade;/g, "™").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">");

// Item names: decoded, tags and whitespace collapsed, sizes and prices dropped, de-duplicated (case-insensitive), sorted.
export function cleanNames(list) {
  const seen = new Map();
  for (const raw of list) {
    if (typeof raw !== "string") continue;
    let n = decode(raw.replace(/<[^>]+>/g, " ")).replace(/[​﻿]/g, "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim();
    n = n.replace(/([®™])[*^†‡]+/g, "$1").replace(/\s*[*^†‡]+$/, "").replace(/\s+[-–|·]\s*\$\s?\d+(\.\d\d)?\+?$/, "")             // trailing price
      .replace(/\s*\(?\b\d+(\.\d+)?\s?(oz|fl oz|ounce|cal|calories)\)?$/i, "") // trailing size / calories
      .replace(/\s*\(\s*\d+(\.\d+)?\s?(fl\.? )?(oz|ml|l|ounce)\b[^)]*\)/i, "")      // "(20 oz bottle)", "(16 oz)"
      .replace(/\s*\((small|regular|medium|large|kids)\)$/i, "")                     // "(Large)"
      .replace(/^[*\s]*new[*\s!:-]+(?=\S)/i, "")                                    // "***NEW*** …", "NEW …" (a label, not the name)
      .replace(/^(small|regular|medium|large)\s+(?=\S+\s*\S)/i, "")                  // "Large Top Loaded Fries"
      .replace(/^\d+(\.\d+)?\s?(fl\.?\s)?oz\.?\s+/i, "")                            // "20 oz. Coke"
      .replace(/\s+/g, " ").trim();
    if (!n || n.length < 2) continue;
    const key = n.toLowerCase();
    if (!seen.has(key)) seen.set(key, n);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" }));
}

// PDF links on a page (absolute URLs), sorted. `extra` is a regex source for PDF links without ".pdf" in them.
export function pdfLinks(html, base, extra) {
  const out = new Set();
  if (extra) for (const m of html.matchAll(new RegExp(extra, "g"))) { try { out.add(new URL(m[0], base).href); } catch { /* skip */ } }
  for (const m of html.matchAll(/(?:href|src|data-href|url)\s*[=:]\s*["']([^"']+?\.pdf(?:\?[^"']*)?)["']/gi)) {
    try { out.add(new URL(decode(m[1]), base).href); } catch { /* skip */ }
  }
  for (const m of html.matchAll(/https?:\\?\/\\?\/[^"'\s<>]+?\.pdf(?:\?[^"'\s<>]*)?/gi)) out.add(m[0].replace(/\\\//g, "/"));
  return [...new Set([...out].map(u => u.replace(/([^:])\/{2,}/g, "$1/")))].sort();
}

export const nextData = html => {
  const m = /<script id="__NEXT_DATA__" type="application\/json"[^>]*>([\s\S]*?)<\/script>/.exec(html);
  if (!m) throw new Error("no __NEXT_DATA__ on page");
  return JSON.parse(m[1]);
};

// Walk any JSON and collect values for a key.
export function collect(obj, pick, out = []) {
  if (Array.isArray(obj)) { for (const v of obj) collect(v, pick, out); return out; }
  if (obj && typeof obj === "object") {
    const hit = pick(obj); if (hit !== undefined && hit !== null) out.push(hit);
    for (const v of Object.values(obj)) collect(v, pick, out);
  }
  return out;
}

// Read the same menu at several stores (one after another) and put the item names together. One store can drop or never
// sell an item, so an item counts as gone only when every store lacks it. A store that fails fails the whole check:
// a partial list would look like items disappearing.
export async function acrossStores(stores, read) {
  const names = new Set();
  for (const s of stores) {
    const got = (await read(s)).filter(Boolean);
    if (!got.length) throw new Error(`store ${s || "(none picked)"}: no items`);
    for (const n of got) names.add(n);
  }
  return [...names];
}
