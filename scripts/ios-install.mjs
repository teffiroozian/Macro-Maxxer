// Rebuild, sync and install the iOS app on a paired iPhone, over Wi-Fi or cable.
//
//   npm run ios:install               build everything and install
//   npm run ios:install -- --check    only report whether the phone is reachable
//   npm run ios:install -- --no-build install the last build again
//   npm run ios:install -- --renew    let Xcode renew an expired signing profile
//   npm run ios:live                  install a dev build that loads `npm run dev:ios`
//                                     from this Mac over Wi-Fi and live-reloads
//
// A live install keeps loading the Mac until a normal ios:install replaces it.
// Set IOS_LIVE_HOST to override the Mac address the live build points at.
//
// Installs over the existing app and never uninstalls it, so app data stays.
// Set IOS_DEVICE to a UDID when more than one iPhone is paired.
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { homedir, networkInterfaces, tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// Outside the repository, so builds leave nothing to commit.
const derivedData = path.join(homedir(), "Library/Developer/Xcode/DerivedData/MacroMaxxer-ios-install");
const appPath = path.join(derivedData, "Build/Products/Debug-iphoneos/App.app");
const FLAGS = ["--check", "--no-build", "--renew", "--live"];
const DEV_PORT = 3001;
const args = process.argv.slice(2);
const unknown = args.filter((arg) => !FLAGS.includes(arg));
if (unknown.length) fail(`Unknown option: ${unknown.join(", ")}. Options: ${FLAGS.join(", ")}`);

function fail(message) {
  console.error(`\n✗ ${message}`);
  process.exit(1);
}

function run(label, command, commandArgs, hint = "", env = process.env) {
  console.log(`\n▸ ${label}`);
  const result = spawnSync(command, commandArgs, { cwd: root, stdio: "inherit", env });
  if (result.error || result.status !== 0) {
    fail(`${label} failed.${result.error ? ` ${result.error.message}` : ""}${hint ? `\n${hint}` : ""}`);
  }
}

function findPhone() {
  const folder = mkdtempSync(path.join(tmpdir(), "ios-install-"));
  const file = path.join(folder, "devices.json");
  try {
    const result = spawnSync("xcrun", ["devicectl", "list", "devices", "--quiet", "--timeout", "20", "--json-output", file], { encoding: "utf8" });
    if (!existsSync(file)) fail(`Could not list devices. ${result.stderr ?? ""}`);
    const phones = (JSON.parse(readFileSync(file, "utf8")).result?.devices ?? [])
      .map(({ properties: { hardware = {}, connection = {}, state = {} } = {}, deviceProperties = {} }) => ({
        udid: hardware.udid,
        name: state.deviceName ?? deviceProperties.name ?? hardware.marketingName,
        model: hardware.marketingName,
        kind: hardware.deviceType,
        physical: hardware.reality === "physical",
        paired: connection.pairingState === "paired",
        state: connection.state,
        transport: connection.transportType,
      }))
      .filter((device) => device.physical && device.paired && device.kind === "iPhone");
    const wanted = process.env.IOS_DEVICE;
    const matches = wanted ? phones.filter((phone) => phone.udid === wanted) : phones;
    if (matches.length === 0) fail(wanted ? `No paired iPhone has the UDID ${wanted}.` : "No paired iPhone found. Pair it in Xcode, Window > Devices and Simulators.");
    if (matches.length > 1) fail(`Several iPhones are paired. Set IOS_DEVICE to one of:\n${matches.map((phone) => `  ${phone.udid}  ${phone.name}`).join("\n")}`);
    return matches[0];
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

const phone = findPhone();
console.log(`▸ ${phone.name} (${phone.model}): ${phone.state}${phone.transport ? `, ${phone.transport}` : ""}`);
if (!phone.state || phone.state === "unavailable") {
  fail([
    "The iPhone is paired but not reachable, so nothing was built or installed.",
    "  1. Unlock the iPhone and keep the screen on.",
    "  2. Put it on the same Wi-Fi as this Mac, with any VPN off.",
    "  3. On shared or guest Wi-Fi that keeps devices apart, turn on the iPhone's",
    "     Personal Hotspot and join it from this Mac, or use a cable.",
  ].join("\n"));
}
if (args.includes("--check")) process.exit(0);

// The Mac's address on the Wi-Fi network the phone shares (Wi-Fi first).
function lanAddress() {
  if (process.env.IOS_LIVE_HOST) return process.env.IOS_LIVE_HOST;
  const interfaces = networkInterfaces();
  const candidates = ["en0", "en1", ...Object.keys(interfaces)]
    .flatMap((name) => interfaces[name] ?? [])
    .filter((net) => net.family === "IPv4" && !net.internal);
  if (!candidates.length) fail("This Mac has no network address. Join the same Wi-Fi as the iPhone.");
  return candidates[0].address;
}

const signing = ["-allowProvisioningUpdates"];
function buildApp(env) {
  run("Build and sign the app", "xcodebuild", [
    "-project", "ios/App/App.xcodeproj", "-scheme", "App", "-configuration", "Debug",
    "-destination", "generic/platform=iOS", "-derivedDataPath", derivedData, "-quiet",
    ...(args.includes("--renew") ? signing : []),
    "build",
  ], "If the error mentions signing or a profile, run it again with -- --renew", env);
}

if (args.includes("--live")) {
  // IOS_LIVE_URL: a full address such as a Cloudflare tunnel, for networks
  // where the phone can't reach this Mac directly.
  const url = process.env.IOS_LIVE_URL ?? `http://${lanAddress()}:${DEV_PORT}`;
  const reachable = await fetch(url, { signal: AbortSignal.timeout(5000) }).then(() => true, () => false);
  console.log(reachable ? `▸ dev:ios answers at ${url}` : `! Nothing answers at ${url} yet. Start it with: npm run dev:ios`);
  // The bundled copy is only a fallback here, so build it only when missing.
  if (!existsSync(path.join(root, "out/index.html"))) run("Build the web bundle", "npm", ["run", "build:capacitor"]);
  const env = { ...process.env, CAP_SERVER_URL: url };
  run(`Point the iOS app at ${url}`, "npx", ["cap", "sync", "ios"], "", env);
  buildApp(env);
  run("Install over the existing app", "xcrun", ["devicectl", "device", "install", "app", "--device", phone.udid, appPath],
    "The app was not removed. If the profile expired, run: npm run ios:live -- --renew");
  console.log(`\n✓ Installed. Open Macro Maxxer on the phone: it loads ${url} while npm run dev:ios runs.`);
  console.log("  Run npm run ios:install to go back to the bundled app.");
  process.exit(0);
}

if (!args.includes("--no-build")) {
  run("Build the web bundle", "npm", ["run", "build:capacitor"]);
  run("Sync into the iOS project", "npx", ["cap", "sync", "ios"]);
  buildApp(process.env);
} else if (!existsSync(appPath)) {
  fail("There is no earlier build to install. Run without --no-build.");
}

run("Install over the existing app", "xcrun", ["devicectl", "device", "install", "app", "--device", phone.udid, appPath],
  "The app was not removed. If the profile expired, run: npm run ios:install -- --renew");
console.log("\n✓ Installed. App data was left in place.");
