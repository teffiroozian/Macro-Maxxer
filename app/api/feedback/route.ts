// Receives the iPhone app's in-app forms (Request a restaurant, Send feedback)
// and keeps each one as a private JSON file in the project's Vercel Blob store
// (BLOB_READ_WRITE_TOKEN), under submissions/<kind>/. Read them in the Vercel
// dashboard: Storage > macro-maxxer-feedback.
//
// Only the typed fields and the time are stored: no IP address, device id or
// other identifier (privacy policy, "Forms you send"). The iOS build is a
// static export, so scripts/build-capacitor.mjs hides this folder there.
import { put } from "@vercel/blob";
import { cleanSubmission } from "@/lib/feedback/submission";

const ALLOWED_ORIGINS = new Set([
  "capacitor://localhost",
  "https://www.macromaxxer.com",
  "https://macromaxxer.com",
]);
const MAX_BODY = 8_000;

function cors(request: Request): Record<string, string> {
  const origin = request.headers.get("origin");
  return origin && ALLOWED_ORIGINS.has(origin)
    ? { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400", Vary: "Origin" }
    : { Vary: "Origin" };
}

export function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: cors(request) });
}

export async function POST(request: Request) {
  const headers = cors(request);
  const body = await request.text();
  if (body.length > MAX_BODY) return Response.json({ ok: false, error: "Too long" }, { status: 413, headers });
  let parsed: unknown;
  try { parsed = JSON.parse(body); } catch { parsed = null; }
  const submission = cleanSubmission(parsed);
  if (!submission) return Response.json({ ok: false, error: "Missing fields" }, { status: 400, headers });

  const record = { ...submission, receivedAt: new Date().toISOString() };
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    // Local dev has no store: show it in the terminal instead.
    if (process.env.NODE_ENV !== "production") {
      console.log("[feedback]", JSON.stringify(record));
      return Response.json({ ok: true, stored: "dev-log" }, { headers });
    }
    return Response.json({ ok: false, error: "Storage not set up" }, { status: 503, headers });
  }
  const stamp = record.receivedAt.replace(/[:.]/g, "-");
  await put(`submissions/${submission.kind}/${stamp}.json`, JSON.stringify(record, null, 2), {
    access: "private",
    contentType: "application/json",
    addRandomSuffix: true,
  });
  return Response.json({ ok: true }, { headers });
}
