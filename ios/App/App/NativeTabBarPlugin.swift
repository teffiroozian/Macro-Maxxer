import UIKit
import Capacitor
import WebKit

// Liquid Glass tab bar drawn by UIKit on top of the web view (iOS 26 and
// later). The web app keeps its own bar in the DOM, invisible, and tells this
// plugin where it sits, which tab is active and when something covers it.
// Older iOS versions report unsupported and keep showing the web bar.
@objc(NativeTabBarPlugin)
public class NativeTabBarPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "NativeTabBarPlugin"
    public let jsName = "NativeTabBar"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "isSupported", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setRefresh", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setAppearance", returnType: CAPPluginReturnPromise),
    ]

    private var bar: UIView?
    private var refresher: MacroRefreshControl?
    private var dark = false

    // Page slides between screens run in the web page itself
    // (lib/native/pageTransition.ts). Nothing native covers or pictures the
    // web view, so this bar stays on top through every slide.

    @objc func setRefresh(_ call: CAPPluginCall) {
        let enabled = call.getBool("enabled") ?? false
        DispatchQueue.main.async { [weak self] in
            guard let self, let webView = self.bridge?.webView, let host = self.bridge?.viewController?.view else {
                call.resolve()
                return
            }
            if self.refresher == nil {
                let refresher = MacroRefreshControl(webView: webView, host: host)
                refresher.onRefresh = { [weak self] in self?.notifyListeners("refresh", data: [:]) }
                refresher.setDark(self.dark)
                self.refresher = refresher
            }
            self.refresher?.enabled = enabled
            self.refresher?.bringToFront()
            if let bar = self.bar { host.bringSubviewToFront(bar) }
            call.resolve()
        }
    }

    // Paints everything behind the page in the page color, so a pull or a
    // bounce past either end shows the page color, never black.
    @objc func setAppearance(_ call: CAPPluginCall) {
        let dark = call.getBool("dark") ?? false
        DispatchQueue.main.async { [weak self] in
            guard let self, let webView = self.bridge?.webView else {
                call.resolve()
                return
            }
            let page = dark
                ? UIColor(red: 2 / 255, green: 6 / 255, blue: 23 / 255, alpha: 1)
                : UIColor(red: 248 / 255, green: 250 / 255, blue: 252 / 255, alpha: 1)
            webView.isOpaque = false
            webView.backgroundColor = page
            webView.scrollView.backgroundColor = page
            self.bridge?.viewController?.view.backgroundColor = page
            self.dark = dark
            self.refresher?.setDark(dark)
            call.resolve()
        }
    }

    #if DEBUG
    // Test mode for checking the native pieces on a real phone without
    // anyone looking at it: launched with MM_DEBUG_SHOTS=1, the app saves
    // pictures of its own screen and the tab bar's measurements to
    // Documents/debug, where they can be copied off the phone.
    public override func load() {
        guard ProcessInfo.processInfo.environment["MM_DEBUG_SHOTS"] == "1" else { return }
        DispatchQueue.main.asyncAfter(deadline: .now() + 7) { [weak self] in self?.runDebugShots() }
    }

    private func runDebugShots() {
        guard let webView = bridge?.webView, let window = webView.window else { return }
        let folder = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("debug")
        try? FileManager.default.removeItem(at: folder)
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let scroll = webView.scrollView
        func shot(_ name: String) {
            let image = UIGraphicsImageRenderer(bounds: window.bounds).image { _ in
                window.drawHierarchy(in: window.bounds, afterScreenUpdates: true)
            }
            try? image.pngData()?.write(to: folder.appendingPathComponent("\(name).png"))
        }
        func dump(_ view: UIView, _ depth: Int, _ out: inout String) {
            let frame = view.convert(view.bounds, to: window)
            out += String(repeating: "  ", count: depth) + "\(type(of: view)) \(Int(frame.minX)),\(Int(frame.minY)) \(Int(frame.width))x\(Int(frame.height)) hidden=\(view.isHidden) alpha=\(view.alpha)\n"
            if depth < 7 { view.subviews.forEach { dump($0, depth + 1, &out) } }
        }
        var text = "window \(window.bounds) safe \(window.safeAreaInsets)\nscroll offset \(scroll.contentOffset) size \(scroll.contentSize) inset \(scroll.adjustedContentInset)\n"
        if #available(iOS 26.0, *), let glass = bar as? GlassTabBar { text += glass.debugDescriptionForShots }
        if let bar { dump(bar, 0, &text) }
        try? text.write(to: folder.appendingPathComponent("layout.txt"), atomically: true, encoding: .utf8)
        shot("1-rest")
        let steps: [(String, CGFloat)] = [
            ("2-pull", -110),
            ("3-bottom-bounce", max(0, scroll.contentSize.height - scroll.bounds.height) + 90),
        ]
        var delay = 0.0
        for (name, y) in steps {
            delay += 1.2
            DispatchQueue.main.asyncAfter(deadline: .now() + delay) {
                scroll.setContentOffset(CGPoint(x: 0, y: y), animated: false)
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) { shot(name) }
            }
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + delay + 1.5) {
            scroll.setContentOffset(.zero, animated: false)
            // Then page slides, the way taps would: pushes and pops by path
            // and by query, with the bar checked after each. Every slide
            // logs its layers' positions frame by frame (window.__mmSlideLog,
            // lib/native/pageTransition.ts), saved as slides.json.
            func swipe(_ to: Int, _ ms: Int) -> String {
                return """
                (async () => { try {
                  const y = 420, frame = () => new Promise(r => requestAnimationFrame(r));
                  const target = document.elementFromPoint(6, y) || document.body;
                  const fire = (type, x) => { const t = new Touch({ identifier: 7, target, clientX: x, clientY: y, pageX: x, pageY: y + scrollY, screenX: x, screenY: y }); target.dispatchEvent(new TouchEvent(type, { touches: type === 'touchend' ? [] : [t], targetTouches: type === 'touchend' ? [] : [t], changedTouches: [t], bubbles: true, cancelable: true })); };
                  fire('touchstart', 6); const n = Math.round(\(ms) / 16);
                  for (let i = 1; i <= n; i++) { await frame(); fire('touchmove', 6 + (\(to) - 6) * i / n); }
                  await frame(); fire('touchend', \(to));
                } catch (e) { window.__mmSwipeError = String(e); } })(); 1
                """
            }
            let back = "[...document.querySelectorAll('[data-page-root] button[aria-label^=Back]')].find(b => { const r = b.getBoundingClientRect(); return r.width > 0 && r.top >= 0 && r.top < innerHeight; })?.click(); 1"
            let steps: [(String, String, Double)] = [
                ("4-restaurant", "window.__mmSlideDebug = true; window.__mmSlideLog = []; document.querySelector('a[href=\"/restaurant/chipotle\"]')?.click(); 1", 2.0),
                ("5-builder", "[...document.querySelectorAll('button,a')].find(b => /Double High Protein Bowl/.test(b.getAttribute('aria-label') || b.textContent || ''))?.click(); 1", 2.5),
                ("6-back-to-restaurant", back, 2.0),
                ("7-back-to-home", back, 2.0),
                ("8-restaurant2", "document.querySelector('[data-page-root] a[href^=\"/restaurant/\"]:not([href=\"/restaurant/chipotle\"])')?.click(); 1", 2.0),
                ("9-category", "[...document.querySelectorAll('[data-page-root] button')].find(b => /, \\d+ items?$/.test(b.getAttribute('aria-label') || ''))?.click(); 1", 2.0),
                ("10-category-back", back, 2.0),
                // Swipes from the left edge, driven by touch events: a short
                // slow one springs back, a long one goes back to Home.
                ("11-swipe-cancel", swipe(100, 420), 2.0),
                ("12-swipe-back", swipe(270, 260), 2.5),
                ("13-restaurant", "document.querySelector('[data-page-root] a[href=\"/restaurant/chipotle\"]')?.click(); 1", 2.0),
                ("14-swipe-back", swipe(300, 220), 2.5),
            ]
            var bars = ""
            func run(_ index: Int) {
                guard index < steps.count else {
                    webView.evaluateJavaScript("JSON.stringify({ slides: window.__mmSlideLog || [], swipeError: window.__mmSwipeError || null })") { result, _ in
                        try? ((result as? String) ?? "[]").write(to: folder.appendingPathComponent("slides.json"), atomically: true, encoding: .utf8)
                        try? bars.write(to: folder.appendingPathComponent("after-slide.txt"), atomically: true, encoding: .utf8)
                        try? "done".write(to: folder.appendingPathComponent("done.txt"), atomically: true, encoding: .utf8)
                    }
                    return
                }
                let (name, script, wait) = steps[index]
                webView.evaluateJavaScript(script, completionHandler: nil)
                DispatchQueue.main.asyncAfter(deadline: .now() + wait) { [weak self] in
                    shot(name)
                    webView.evaluateJavaScript("location.pathname + location.search") { url, _ in
                        bars += "\(name) \((url as? String) ?? "?") " + (self?.bar.map { "bar hidden=\($0.isHidden) alpha=\($0.alpha) frame=\($0.frame)" } ?? "no bar") + "\n"
                        run(index + 1)
                    }
                }
            }
            run(0)
        }
    }
    #endif

    @objc func isSupported(_ call: CAPPluginCall) {
        if #available(iOS 26.0, *) {
            call.resolve(["supported": true])
        } else {
            call.resolve(["supported": false])
        }
    }

    @objc func update(_ call: CAPPluginCall) {
        guard #available(iOS 26.0, *) else {
            call.resolve()
            return
        }
        let state = GlassTabBarState(
            visible: call.getBool("visible") ?? false,
            active: call.getString("active") ?? "",
            badge: call.getInt("badge") ?? 0,
            dark: call.getBool("dark") ?? false,
            frame: CGRect(
                x: call.getDouble("x") ?? 0,
                y: call.getDouble("y") ?? 0,
                width: call.getDouble("width") ?? 0,
                height: call.getDouble("height") ?? 62
            )
        )
        DispatchQueue.main.async { [weak self] in
            guard let self, let host = self.bridge?.viewController?.view else { return }
            let glassBar: GlassTabBar
            if let existing = self.bar as? GlassTabBar {
                glassBar = existing
            } else {
                glassBar = GlassTabBar(frame: host.bounds)
                glassBar.autoresizingMask = [.flexibleWidth, .flexibleHeight]
                glassBar.onTap = { [weak self] id in
                    self?.notifyListeners("tap", data: ["id": id])
                }
                host.addSubview(glassBar)
                self.bar = glassBar
            }
            host.bringSubviewToFront(glassBar)
            glassBar.apply(state)
            call.resolve()
        }
    }
}

struct GlassTabBarState {
    var visible: Bool
    var active: String
    var badge: Int
    var dark: Bool
    var frame: CGRect
}

// The four tabs are a real UITabBar, so they get everything iOS tab bars do:
// Liquid Glass, the lens that follows your finger when you hold and slide
// across the tabs, and instant selection. Small labels under the icons. The Order
// bag is its own glass circle beside it.
@available(iOS 26.0, *)
final class GlassTabBar: UIView, UITabBarDelegate {
    var onTap: ((String) -> Void)?

    private struct Tab {
        let id: String
        let label: String
        // Tabler icons, kept as vector template images in the asset catalog.
        var image: String { "tab-\(id)" }
        var selectedImage: String { "tab-\(id)-fill" }
    }

    private let tabs = [
        Tab(id: "home", label: "Home"),
        Tab(id: "search", label: "Search"),
        Tab(id: "saved", label: "Saved"),
        Tab(id: "profile", label: "Profile"),
    ]
    // The app's green: emerald 700 in light, emerald 500 in dark.
    private let green = UIColor { traits in
        traits.userInterfaceStyle == .dark
            ? UIColor(red: 0.063, green: 0.725, blue: 0.506, alpha: 1)
            : UIColor(red: 0.016, green: 0.47, blue: 0.34, alpha: 1)
    }

    private let tabBar = UITabBar()
    private var items: [UITabBarItem] = []
    private let orderGlass = UIVisualEffectView()
    private let orderButton = UIButton(type: .custom)
    private let badgeLabel = UILabel()
    private var state = GlassTabBarState(visible: false, active: "", badge: 0, dark: false, frame: .zero)
    // What the bar shows right now. A tap sets it at once, so the icon turns
    // green on touch instead of after the page has changed.
    private var shownActive = ""
    private var tappedAt: Date?
    private var hasLaidOut = false

    override init(frame: CGRect) {
        super.init(frame: frame)
        backgroundColor = .clear
        isHidden = true
        alpha = 0

        items = tabs.enumerated().map { index, tab in
            let item = UITabBarItem(
                title: tab.label,
                image: UIImage(named: tab.image),
                selectedImage: UIImage(named: tab.selectedImage)
            )
            // Small labels under the icons.
            let font = UIFont.systemFont(ofSize: 10, weight: .semibold)
            item.setTitleTextAttributes([.font: font], for: .normal)
            item.setTitleTextAttributes([.font: font], for: .selected)
            item.tag = index
            item.accessibilityLabel = tab.label
            item.accessibilityIdentifier = "tab-\(tab.id)"
            return item
        }
        tabBar.items = items
        tabBar.delegate = self
        tabBar.tintColor = green
        tabBar.unselectedItemTintColor = .label
        addSubview(tabBar)

        let orderEffect = UIGlassEffect()
        orderEffect.isInteractive = true
        orderGlass.effect = orderEffect
        orderGlass.clipsToBounds = true
        orderGlass.cornerConfiguration = .capsule()
        orderButton.accessibilityIdentifier = "tab-order"
        orderButton.addAction(UIAction { [weak self] _ in self?.select("order") }, for: .touchUpInside)
        orderGlass.contentView.addSubview(orderButton)
        addSubview(orderGlass)

        badgeLabel.font = .systemFont(ofSize: 11, weight: .bold)
        badgeLabel.textColor = .white
        badgeLabel.textAlignment = .center
        badgeLabel.layer.cornerRadius = 9
        badgeLabel.layer.masksToBounds = true
        badgeLabel.isUserInteractionEnabled = false
        addSubview(badgeLabel)
    }

    required init?(coder: NSCoder) { fatalError("init(coder:) has not been implemented") }

    // Only the bar and the bag take touches; everything else falls to the web view.
    override func hitTest(_ point: CGPoint, with event: UIEvent?) -> UIView? {
        guard !isHidden, alpha > 0.01 else { return nil }
        let hit = super.hitTest(point, with: event)
        return hit === self ? nil : hit
    }

    func tabBar(_ tabBar: UITabBar, didSelect item: UITabBarItem) {
        select(tabs[item.tag].id)
    }

    private let tapHaptic = UISelectionFeedbackGenerator()

    private func select(_ id: String) {
        // A light tick on every tab tap, as system tab bars give.
        tapHaptic.selectionChanged()
        tappedAt = Date()
        if shownActive != id {
            shownActive = id
            configure(animated: true)
        }
        onTap?(id)
    }

    func apply(_ next: GlassTabBarState) {
        let previous = state
        state = next
        overrideUserInterfaceStyle = next.dark ? .dark : .light

        // Right after a tap the page may still report the old tab for a
        // moment. Keep the tapped one until the page catches up.
        let recentlyTapped = tappedAt.map { Date().timeIntervalSince($0) < 0.8 } ?? false
        if !recentlyTapped || next.active == shownActive {
            tappedAt = next.active == shownActive ? nil : tappedAt
            if shownActive != next.active {
                shownActive = next.active
            }
        }
        configure(animated: hasLaidOut)
        setNeedsLayout()
        layoutIfNeeded()

        if next.visible != previous.visible || !hasLaidOut {
            if next.visible { isHidden = false }
            UIView.animate(withDuration: 0.18, delay: 0, options: [.beginFromCurrentState, .allowUserInteraction]) {
                self.alpha = next.visible ? 1 : 0
            } completion: { _ in
                if !self.state.visible { self.isHidden = true }
            }
        }

        if next.badge > previous.badge && hasLaidOut && !UIAccessibility.isReduceMotionEnabled {
            badgeLabel.transform = CGAffineTransform(scaleX: 1.3, y: 1.3)
            UIView.animate(withDuration: 0.3, delay: 0, usingSpringWithDamping: 0.5, initialSpringVelocity: 0.8) {
                self.badgeLabel.transform = .identity
            }
        }
        hasLaidOut = true
    }

    private func configure(animated: Bool) {
        let index = tabs.firstIndex { $0.id == shownActive }
        let item = index.map { items[$0] }
        if tabBar.selectedItem !== item {
            tabBar.selectedItem = item
        }

        let orderActive = shownActive == "order"
        let update = {
            var config = UIButton.Configuration.plain()
            config.image = UIImage(systemName: orderActive ? "bag.fill" : "bag")
            config.preferredSymbolConfigurationForImage = UIImage.SymbolConfiguration(pointSize: 21, weight: .medium)
            config.baseForegroundColor = orderActive ? self.green : .label
            self.orderButton.configuration = config
        }
        if animated {
            UIView.transition(with: orderButton, duration: 0.15, options: [.transitionCrossDissolve, .allowUserInteraction], animations: update)
        } else {
            update()
        }
        orderButton.accessibilityLabel = state.badge > 0
            ? "Order, \(state.badge) item\(state.badge == 1 ? "" : "s")"
            : "Order"
        orderButton.accessibilityTraits = orderActive ? [.button, .selected] : .button

        badgeLabel.text = state.badge > 99 ? "99+" : "\(state.badge)"
        badgeLabel.isHidden = state.badge <= 0 || orderActive
        badgeLabel.backgroundColor = green
    }

    override func layoutSubviews() {
        super.layoutSubviews()
        let frame = state.frame
        guard frame.width > 0 else { return }

        let height = frame.height
        let gap: CGFloat = 10
        let tabsWidth = max(0, frame.width - height - gap)
        // iOS 26 draws the tab capsule inside the bar's frame with insets of
        // its own (on a 62pt bar it came out 41pt tall). Grow the bar's frame
        // until the capsule itself fills the target rect, then put an Order
        // circle of the same height beside it.
        let target = CGRect(x: frame.minX, y: frame.minY, width: tabsWidth, height: height)
        // Start from the last fitted frame for this target, so a settled bar
        // is never knocked back to the small size and re-laid out.
        var barFrame = fitted?.target == target ? fitted!.bar : target
        fitLog = ""
        for _ in 0..<4 {
            if tabBar.frame != barFrame { tabBar.frame = barFrame }
            tabBar.setNeedsLayout()
            tabBar.layoutIfNeeded()
            let found = tabCapsuleFrame()
            fitLog += "fit bar \(tabBar.frame) capsule \(found.map { "\($0)" } ?? "none")\n"
            guard let capsule = found else { break }
            let dl = capsule.minX - target.minX, dt = capsule.minY - target.minY
            let dr = target.maxX - capsule.maxX, db = target.maxY - capsule.maxY
            if abs(dl) + abs(dt) + abs(dr) + abs(db) < 1 { break }
            barFrame = CGRect(
                x: barFrame.minX - dl,
                y: barFrame.minY - dt,
                width: barFrame.width + dl + dr,
                height: barFrame.height + dt + db
            )
        }
        fitted = (target, tabBar.frame)
        let capsule = tabCapsuleFrame() ?? target
        let size = capsule.height
        let circle = CGRect(x: capsule.maxX + gap, y: capsule.midY - size / 2, width: size, height: size)
        orderGlass.frame = circle
        orderButton.frame = orderGlass.bounds

        let badgeWidth = max(18, badgeLabel.intrinsicContentSize.width + 10)
        badgeLabel.frame = CGRect(x: orderGlass.frame.maxX - badgeWidth - 6, y: orderGlass.frame.minY + 6, width: badgeWidth, height: 18)
    }

    // The glass capsule UITabBar draws for its tabs, in this view's
    // coordinates: the widest descendant that is shorter than the bar.
    func tabCapsuleFrame() -> CGRect? {
        let bar = tabBar.bounds
        var best: CGRect?
        func visit(_ view: UIView, _ depth: Int) {
            for child in view.subviews where !child.isHidden && child.alpha > 0.01 {
                let rect = child.convert(child.bounds, to: self)
                if rect.height >= 36, rect.height < bar.height - 0.5, rect.width >= bar.width * 0.7,
                   rect.width > (best?.width ?? 0) - 0.5, rect.height > (best?.height ?? 0) {
                    best = rect
                }
                if depth < 5 { visit(child, depth + 1) }
            }
        }
        visit(tabBar, 0)
        return best
    }

    private var fitLog = ""
    private var fitted: (target: CGRect, bar: CGRect)?

    var debugDescriptionForShots: String {
        fitLog + "tabBar \(tabBar.frame) capsule \(tabCapsuleFrame().map { "\($0)" } ?? "none") order \(orderGlass.frame)\n"
    }
}
