#if DEBUG
import UIKit
import WebKit

// Test mode for the App Store screenshots, on a real phone. Launched with
// MM_DEBUG_SHOTS=store, the app walks itself to six screens with the taps a
// person would make (Chick-fil-A ranked by Protein Score, Grilled Nuggets,
// a Chipotle bowl, the Order page, Search and Saved), saves a full-resolution
// picture of each to Documents/debug/store, and then puts back whatever the
// app had stored before the run. Nobody needs to touch the phone.
final class StoreShots {
    private static var running: StoreShots?

    static func startIfAsked(_ webView: WKWebView) {
        guard ProcessInfo.processInfo.environment["MM_DEBUG_SHOTS"] == "store", running == nil else { return }
        let shots = StoreShots(webView)
        running = shots
        DispatchQueue.main.asyncAfter(deadline: .now() + 6) { shots.start() }
    }

    private let webView: WKWebView
    private let folder: URL
    private var log = ""
    private var backup = "{}"

    private init(_ webView: WKWebView) {
        self.webView = webView
        folder = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("debug/store")
    }

    private func note(_ line: String) {
        log += String(format: "%.1f ", CACurrentMediaTime()) + line + "\n"
        try? log.write(to: folder.appendingPathComponent("log.txt"), atomically: true, encoding: .utf8)
    }

    private func start() {
        try? FileManager.default.removeItem(at: folder)
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        webView.window?.overrideUserInterfaceStyle = .light
        note("start, screen \(UIScreen.main.bounds.size) scale \(UIScreen.main.scale)")
        step("prep") { [self] backup in
            self.backup = backup
            try? backup.write(to: folder.appendingPathComponent("storage-backup.json"), atomically: true, encoding: .utf8)
            reload {
                self.run([
                    ("rank", "AS_1_Rank"), ("score", "AS_2_Score"), ("build", "AS_3_Build"), ("addBowl", nil),
                    ("lunch", nil), ("order", "AS_4_Order"), ("search", "AS_5_Search"), ("saved", "AS_6_Saved"),
                ]) { self.finish() }
            }
        }
    }

    private func finish() {
        step("restore", backup) { [self] _ in
            reload {
                self.note("done")
                try? "done".write(to: self.folder.appendingPathComponent("done.txt"), atomically: true, encoding: .utf8)
                StoreShots.running = nil
            }
        }
    }

    private func run(_ steps: [(String, String?)], then done: @escaping () -> Void) {
        guard let (name, shot) = steps.first else { return done() }
        step(name) { [self] _ in
            if let shot { save(shot) }
            run(Array(steps.dropFirst()), then: done)
        }
    }

    private func reload(_ then: @escaping () -> Void) {
        webView.evaluateJavaScript("location.reload(); 1", completionHandler: nil)
        DispatchQueue.main.asyncAfter(deadline: .now() + 7, execute: then)
    }

    private func step(_ name: String, _ arg: String = "", then: @escaping (String) -> Void) {
        webView.evaluateJavaScript(StoreShots.script) { [self] _, error in
            if let error { note("inject failed: \(error)") }
            webView.callAsyncJavaScript("return await window.__mmStoreShot(name, arg)", arguments: ["name": name, "arg": arg], in: nil, in: .page) { [self] result in
                let value: String
                switch result {
                case .success(let any): value = (any as? String) ?? "?"
                case .failure(let error): value = "ERROR \(error)"
                }
                note("\(name): " + (name == "prep" ? "\(value.count) bytes kept" : value))
                then(value)
            }
        }
    }

    // The whole window, glass tab bar included, at the screen's own scale.
    private func save(_ name: String) {
        guard let window = webView.window else { return note("no window for \(name)") }
        let format = UIGraphicsImageRendererFormat()
        format.scale = window.screen.scale
        format.opaque = true
        let image = UIGraphicsImageRenderer(bounds: window.bounds, format: format).image { _ in
            window.drawHierarchy(in: window.bounds, afterScreenUpdates: true)
        }
        if let data = image.pngData() {
            try? data.write(to: folder.appendingPathComponent(name + ".png"))
            note("saved \(name).png \(Int(image.size.width * image.scale))x\(Int(image.size.height * image.scale))")
        }
    }

    private static let script = #"""
(() => {
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const label = el => (el.getAttribute("aria-label") || el.textContent || "").trim();
  const shown = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const outsideSheets = el => !el.closest("[role=dialog]");
  async function find(test, { timeout = 8000, root = document, selector = "button,a" } = {}) {
    const end = Date.now() + timeout;
    while (Date.now() < end) {
      const el = [...root.querySelectorAll(selector)].find(test);
      if (el) return el;
      await wait(100);
    }
    throw new Error("not found: " + test.toString().slice(0, 120));
  }
  async function tap(test, options) {
    const el = await find(test, options);
    el.click();
    return el;
  }
  // Waits for the screen's pictures and fonts, so nothing is half drawn.
  async function settle(ms = 1200) {
    await wait(ms);
    await document.fonts?.ready;
    const end = Date.now() + 6000;
    while (Date.now() < end) {
      const pending = [...document.images].filter(img => shown(img) && img.getBoundingClientRect().top < innerHeight && !img.complete);
      if (!pending.length) break;
      await wait(150);
    }
    await wait(400);
  }
  const tab = name => tap(b => b.tagName === "BUTTON" && (label(b) === name || label(b).startsWith(name + ",")) && !!b.closest("nav"));
  const cart = () => JSON.parse(localStorage.getItem("macro-maxxer:cart") || '{"items":[]}').items;
  async function answerMixedRestaurant(choice) {
    await wait(700);
    const button = [...document.querySelectorAll("button")].find(b => label(b) === choice);
    if (button) { button.click(); await wait(700); }
  }

  const steps = {
    // Keeps whatever the phone had, then starts clean: no onboarding, empty order.
    async prep() {
      const backup = JSON.stringify(Object.fromEntries(Object.keys(localStorage).map(key => [key, localStorage.getItem(key)])));
      localStorage.clear();
      localStorage.setItem("macro-maxxer:onboarded", String(Date.now()));
      return backup;
    },
    async build() {
      const sheetBack = [...document.querySelectorAll("[role=dialog] button")].find(b => label(b).startsWith("Back") && shown(b));
      if (sheetBack) { sheetBack.click(); await wait(1500); }
      await tab("Home");
      await wait(1500);
      await tap(a => a.matches('a[href="/restaurant/chipotle"]') && shown(a));
      await tap(b => /^Bowl, starts at/.test(b.getAttribute("aria-label") || ""), { timeout: 10000 });
      for (const name of ["Chicken", "White Rice", "Fajita Veggies", "Fresh Tomato Salsa", "Cheese", "Romaine Lettuce"]) {
        await tap(b => outsideSheets(b) && (b.getAttribute("aria-label") || "").startsWith(name + ", "));
        await wait(350);
      }
      scrollTo(0, 0);
      await settle(1500);
      return document.body.innerText.match(/Your bowl[^\n]*/)?.[0] ?? "built";
    },
    async addBowl() {
      await tap(b => outsideSheets(b) && label(b) === "Add to order");
      await answerMixedRestaurant("Add Anyway");
      await wait(800);
      window.__mmBowl = cart().find(item => item.restaurantId === "chipotle");
      return window.__mmBowl ? `bowl ${JSON.stringify(window.__mmBowl.macrosPerItem)}` : "no bowl in order";
    },
    async rank() {
      await tap(a => a.matches('a[href="/restaurant/chickfila"]') && shown(a));
      await tap(b => label(b) === "Refine", { timeout: 10000 });
      await wait(700);
      await tap(b => label(b).startsWith("Rank by"), { root: document.querySelector("[role=dialog]") ?? document });
      await wait(600);
      await tap(b => label(b) === "Protein Score" && !!b.closest("[role=dialog]"));
      await wait(500);
      await tap(b => /^Show \d+ items/.test(label(b)) && !!b.closest("[role=dialog]"));
      await wait(1200);
      const heading = await find(h => label(h) === "Full menu", { selector: "h2,h3" });
      scrollTo(0, heading.getBoundingClientRect().top + scrollY - 150);
      await settle(1500);
      return [...document.querySelectorAll("button")].map(b => b.getAttribute("aria-label") || "").filter(l => /^Number [1-4],/.test(l)).join(" | ");
    },
    async score() {
      await tap(b => /^Number 1, Grilled Nuggets/.test(b.getAttribute("aria-label") || ""));
      await settle(2000);
      return document.querySelector("[role=dialog] h1, [role=dialog] h2")?.textContent ?? "item open";
    },
    // The order the Order page shows: a Chick-fil-A lunch in place of the bowl.
    async lunch() {
      await tab("Home");
      await wait(1500);
      await tap(a => a.matches('a[href="/restaurant/chickfila"]') && shown(a));
      await tap(b => label(b) === "Add Grilled Chicken Sandwich", { timeout: 10000 });
      await answerMixedRestaurant("Replace Meal");
      await tap(b => label(b) === "Add Grilled Nuggets");
      await wait(800);
      return cart().map(item => item.name).join(" + ");
    },
    async order() {
      const lunch = cart().filter(item => item.restaurantId === "chickfila");
      const now = Date.now();
      const meals = [
        { id: "store-shot-lunch", name: "Post-gym lunch", savedAt: now, items: lunch },
        ...(window.__mmBowl ? [{ id: "store-shot-bowl", name: "Lean bowl", savedAt: now - 60000, items: [window.__mmBowl] }] : []),
      ];
      localStorage.setItem("macro-maxxer:saved-meals", JSON.stringify({ version: 1, entries: meals }));
      window.dispatchEvent(new Event("macro-maxxer:home-collections-change"));
      await tab("Order");
      await settle(1800);
      scrollTo(0, 0);
      await wait(300);
      return `order ${lunch.map(item => item.name).join(" + ")}; ${document.body.innerText.match(/[\d,]+\s*\ncalories/i)?.[0]?.replace(/\s+/g, " ") ?? ""}`;
    },
    async search() {
      await tab("Restaurants");
      await wait(1500);
      const input = await find(el => el.id === "native-search-input", { selector: "input" });
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, "grilled chicken");
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.blur();
      await settle(2500);
      scrollTo(0, 0);
      return document.body.innerText.slice(0, 200).replace(/\s+/g, " ");
    },
    async saved() {
      await tab("Saved");
      await settle(1800);
      scrollTo(0, 0);
      await wait(300);
      return document.body.innerText.slice(0, 200).replace(/\s+/g, " ");
    },
    // Puts back what the phone had before the run.
    async restore(backup) {
      localStorage.clear();
      for (const [key, value] of Object.entries(JSON.parse(backup || "{}"))) localStorage.setItem(key, value);
      return "restored";
    },
  };

  window.__mmStoreShot = async (name, arg) => {
    try { return String(await steps[name](arg)); }
    catch (error) { return "ERROR " + String(error && error.message || error); }
  };
})();

"""#
}
#endif
