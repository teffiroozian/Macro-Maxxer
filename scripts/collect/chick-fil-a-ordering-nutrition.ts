import { mkdir, rename, unlink, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

// --out <dir> writes the capture somewhere else (the config import engine uses
// data/restaurants/staging/chick-fil-a/evidence); default is the August raw/ folder.
const OUT_ARG = process.argv.indexOf("--out");
const OUT_DIR = OUT_ARG >= 0 ? process.argv[OUT_ARG + 1] : "data/restaurants/chick-fil-a/raw";
const RESTAURANT = "Chick-fil-A";
const LOCATION_ID = "04094";
const LANGUAGE = "en-US";
// The ordering app's own guest sign-in: it returns a short-lived token for browsing the menu.
const GUEST_SESSION_URL = "https://order.chick-fil-a.com/api/guest-session";
const ORDER_API_URL = "https://order.api.my.chick-fil-a.com/";
const SOURCE_PATH = `orders/locations/2.0/${LOCATION_ID}/menu/client/nutrition?language=${LANGUAGE}`;
const SOURCE_URL = new URL(SOURCE_PATH, ORDER_API_URL).toString();
const OUTPUT_PATH = resolve(OUT_DIR, "ordering-nutrition.json");
const SOURCE_METADATA_PATH = resolve(OUT_DIR, "ordering-nutrition-source.json");

type JsonObject = Record<string, unknown>;

function isJsonObject(value: unknown): value is JsonObject {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

async function parseJsonResponse(
  response: Response,
  label: string,
): Promise<unknown> {
  const text = await response.text();
  if (text.trim() === "") {
    throw new Error(`${label} returned an empty response.`);
  }

  try {
    return JSON.parse(text) as unknown;
  } catch (error) {
    throw new Error(`${label} returned invalid JSON.`, { cause: error });
  }
}

async function getGuestAccessToken(): Promise<string> {
  let response: Response;
  try {
    response = await fetch(GUEST_SESSION_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ country: "US" }),
    });
  } catch (error) {
    throw new Error("Failed to create a Chick-fil-A guest session.", {
      cause: error,
    });
  }

  if (!response.ok) {
    throw new Error(
      `Failed to create a Chick-fil-A guest session: ${response.status} ${response.statusText}.`,
    );
  }

  const data = await parseJsonResponse(response, "Chick-fil-A guest session");
  const accessToken = isJsonObject(data) ? data.access_token : undefined;
  if (typeof accessToken !== "string" || accessToken.trim() === "") {
    throw new Error(
      "Chick-fil-A's guest-session response did not contain an access token.",
    );
  }

  return accessToken;
}

async function fetchOrderingNutrition(accessToken: string): Promise<JsonObject> {
  let response: Response;

  try {
    response = await fetch(SOURCE_URL, {
      headers: { Authorization: `Bearer ${accessToken}` },
      redirect: "follow",
    });
  } catch (error) {
    throw new Error(`Failed to fetch ${SOURCE_URL}.`, { cause: error });
  }

  if (!response.ok) {
    throw new Error(
      `Failed to fetch ${SOURCE_URL}: ${response.status} ${response.statusText}.`,
    );
  }

  const data = await parseJsonResponse(
    response,
    "Chick-fil-A ordering nutrition API",
  );
  if (!isJsonObject(data) || !Array.isArray(data.items) || data.items.length === 0) {
    throw new Error(
      "Chick-fil-A's ordering nutrition API returned no item records; existing raw files were not changed.",
    );
  }

  for (const [index, item] of data.items.entries()) {
    if (!isJsonObject(item) || typeof item.tag !== "string" || item.tag.trim() === "") {
      throw new Error(`Ordering nutrition item ${index} has no source tag.`);
    }
  }

  return data;
}

function getLocalDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

async function writeAtomically(path: string, contents: string): Promise<void> {
  const temporaryPath = `${path}.${process.pid}.tmp`;

  try {
    await writeFile(temporaryPath, contents, "utf8");
    await rename(temporaryPath, path);
  } catch (error) {
    await unlink(temporaryPath).catch(() => undefined);
    throw error;
  }
}

async function main(): Promise<void> {
  const accessToken = await getGuestAccessToken();
  const data = await fetchOrderingNutrition(accessToken);
  const items = data.items as unknown[];
  const metadata: JsonObject = {
    restaurant: RESTAURANT,
    sourceType: "official-ordering-nutrition-api",
    source: SOURCE_URL,
    locationId: LOCATION_ID,
    language: LANGUAGE,
    retrieved: getLocalDate(),
    itemCount: items.length,
  };

  await mkdir(dirname(OUTPUT_PATH), { recursive: true });
  await writeAtomically(OUTPUT_PATH, `${JSON.stringify(data, null, 2)}\n`);
  await writeAtomically(
    SOURCE_METADATA_PATH,
    `${JSON.stringify(metadata, null, 2)}\n`,
  );

  console.log(
    `Collected ${items.length} Chick-fil-A ordering nutrition records for location ${LOCATION_ID}.`,
  );
  console.log("Saved to data/restaurants/chick-fil-a/raw/ordering-nutrition.json");
}

main().catch((error: unknown) => {
  console.error(
    `Chick-fil-A ordering nutrition collection failed: ${
      error instanceof Error ? error.message : String(error)
    }`,
  );
  process.exitCode = 1;
});
