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
        CAPPluginMethod(name: "beginSlide", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "finishSlide", returnType: CAPPluginReturnPromise),
    ]

    private var bar: UIView?
    private var refresher: MacroRefreshControl?
    private var dark = false

    // MARK: Page slides
    //
    // A push or pop between screens, run by UIKit. A picture of the current
    // screen goes under the web view, and the web view turns almost fully
    // transparent while the next page renders in it, so the person keeps
    // seeing the old screen. Then the web view itself slides in from the
    // right over the picture (or, going back, the picture slides off to the
    // right over the web view). The web view is never covered: covering it
    // made every picture of it show the cover instead of the new page.
    private var slideCover: UIView?
    private var slideDim: UIView?
    private var slideDirection = "forward"
    var slideLog = ""
    private var slideCount = 0
    private let slideClock = Date()
    private func mark(_ what: String) { slideLog += "\(Int(Date().timeIntervalSince(slideClock) * 1000)) \(what)\n" }

    private func endSlide(_ webView: WKWebView) {
        slideCover?.removeFromSuperview()
        slideDim?.removeFromSuperview()
        slideCover = nil
        slideDim = nil
        webView.alpha = 1
        webView.transform = .identity
        webView.layer.shadowOpacity = 0
    }

    @objc func beginSlide(_ call: CAPPluginCall) {
        let direction = call.getString("direction") ?? "forward"
        mark("beginSlide called")
        DispatchQueue.main.async { [weak self] in
            guard let self, let webView = self.bridge?.webView, let host = self.bridge?.viewController?.view else {
                call.resolve(["ok": false])
                return
            }
            self.endSlide(webView)
            // WebKit's own picture of the page. (Drawing the view hierarchy
            // instead sometimes gave an all-black picture on the phone.)
            let config = WKSnapshotConfiguration()
            config.afterScreenUpdates = true // waits for unpainted parts, e.g. right after a scroll
            webView.takeSnapshot(with: config) { [weak self] image, _ in
                guard let self else { return }
                let light = image.map { Self.brightness($0) } ?? 0
                self.mark("old picture taken, brightness \(Int(light * 100))")
                // No picture, or a black one: skip the slide and just navigate.
                guard let image, light > 0.08 else {
                    call.resolve(["ok": false])
                    return
                }
                #if DEBUG
                if ProcessInfo.processInfo.environment["MM_DEBUG_SHOTS"] == "1" {
                    let folder = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("debug")
                    try? image.jpegData(compressionQuality: 0.5)?.write(to: folder.appendingPathComponent("cover\(self.slideCount + 1).jpg"))
                }
                #endif
                let cover = UIImageView(image: image)
                cover.frame = webView.frame
                cover.isUserInteractionEnabled = true // swallow taps while the next page loads
                // On top of the web view: the person keeps seeing the screen
                // they were on while the next page renders underneath.
                host.insertSubview(cover, aboveSubview: webView)
                if let bar = self.bar { host.bringSubviewToFront(bar) }
                self.slideCover = cover
                self.slideDirection = direction
                // Never leave the app stuck on a picture if the page doesn't report back.
                DispatchQueue.main.asyncAfter(deadline: .now() + 2) { [weak self, weak cover] in
                    guard let self, let cover, self.slideCover === cover else { return }
                    self.endSlide(webView)
                }
                call.resolve(["ok": true])
            }
        }
    }

    // Average brightness of a picture, 0 (black) to 1 (white).
    private static func brightness(_ image: UIImage) -> CGFloat {
        guard let cg = image.cgImage else { return 0 }
        var pixels = [UInt8](repeating: 0, count: 8 * 8 * 4)
        guard let context = CGContext(data: &pixels, width: 8, height: 8, bitsPerComponent: 8, bytesPerRow: 32,
                                      space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return 0 }
        context.draw(cg, in: CGRect(x: 0, y: 0, width: 8, height: 8))
        var total = 0
        for i in stride(from: 0, to: pixels.count, by: 4) { total += Int(pixels[i]) + Int(pixels[i + 1]) + Int(pixels[i + 2]) }
        return CGFloat(total) / CGFloat(64 * 3 * 255)
    }

    @objc func finishSlide(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            guard let self, let webView = self.bridge?.webView, let host = self.bridge?.viewController?.view,
                  let cover = self.slideCover else {
                call.resolve()
                return
            }
            if call.getBool("animate") == false {
                self.endSlide(webView)
                call.resolve()
                return
            }
            self.mark("finishSlide, animating")
            let width = host.bounds.width
            let forward = self.slideDirection != "back"
            let dim = UIView(frame: webView.frame)
            dim.backgroundColor = .black
            dim.isUserInteractionEnabled = false
            self.slideDim = dim
            // The screen that moves the whole width gets the edge shadow.
            let moving: UIView = forward ? webView : cover
            moving.layer.shadowColor = UIColor.black.cgColor
            moving.layer.shadowOpacity = 0.12
            moving.layer.shadowRadius = 12
            moving.layer.shadowOffset = CGSize(width: -4, height: 0)
            if forward {
                // Picture goes under, dimming as it drifts left; page comes in
                // from the right. Both changes land in the same frame.
                host.insertSubview(cover, belowSubview: webView)
                host.insertSubview(dim, aboveSubview: cover)
                dim.alpha = 0
                webView.transform = CGAffineTransform(translationX: width, y: 0)
            } else {
                // Page under, coming back from the left; picture slides off to the right.
                host.insertSubview(cover, aboveSubview: webView)
                host.insertSubview(dim, belowSubview: cover)
                dim.alpha = 0.1
                webView.transform = CGAffineTransform(translationX: -width * 0.3, y: 0)
                dim.transform = webView.transform
            }
            webView.alpha = 1
            if let bar = self.bar { host.bringSubviewToFront(bar) }
            self.refresher?.bringToFront()
            let animator = UIViewPropertyAnimator(duration: 0.42, timingParameters: UISpringTimingParameters(dampingRatio: 1))
            animator.addAnimations {
                if forward {
                    webView.transform = .identity
                    cover.transform = CGAffineTransform(translationX: -width * 0.3, y: 0)
                    dim.transform = cover.transform
                    dim.alpha = 0.1
                } else {
                    cover.transform = CGAffineTransform(translationX: width, y: 0)
                    webView.transform = .identity
                    dim.transform = .identity
                    dim.alpha = 0
                }
            }
            animator.addCompletion { [weak self] _ in
                self?.mark("animation done")
                if self?.slideCover === cover { self?.endSlide(webView) }
            }
            animator.startAnimation()
            #if DEBUG
            self.slideCount += 1
            for delay in [0.03, 0.1, 0.2, 0.3] {
                DispatchQueue.main.asyncAfter(deadline: .now() + delay) { [weak self] in
                    let x = { (v: UIView) in Int(v.layer.presentation()?.affineTransform().tx ?? -999) }
                    self?.mark("at \(delay)s page x \(x(webView)), picture x \(x(cover)), page alpha \(webView.alpha)")
                }
            }
            #endif
            call.resolve()
        }
    }

    // Turns the macro ring pull-to-refresh on for the page showing now.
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

    // Mid-slide pictures, from the render server so they show the moving
    // layers as they are on screen.
    // Pictures of the whole screen mid-slide (what the person sees).
    func captureSlideFrames(_ host: UIView) {
        guard ProcessInfo.processInfo.environment["MM_DEBUG_SHOTS"] == "1", let window = host.window else { return }
        let n = slideCount
        let folder = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("debug")
        for delay in [0.0, 0.08, 0.16, 0.3] {
            DispatchQueue.main.asyncAfter(deadline: .now() + delay) {
                let image = UIGraphicsImageRenderer(bounds: window.bounds, format: { let f = UIGraphicsImageRendererFormat(); f.scale = 1; return f }()).image { _ in
                    window.drawHierarchy(in: window.bounds, afterScreenUpdates: false)
                }
                try? image.jpegData(compressionQuality: 0.6)?.write(to: folder.appendingPathComponent("slide\(n)-\(Int(delay * 1000)).jpg"))
            }
        }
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
            // Then a page slide: open a restaurant the way a tap would, and
            // check the tab bar is still there once the slide has ended.
            // Records what the page does during the slide (URL, loading
            // skeleton, scroll, page height) and films the screen.
            let probe = """
            window.__navlog = []; const t0 = performance.now();
            const tick = () => { const n = performance.now() - t0; window.__navlog.push([Math.round(n), location.pathname + location.search, !!document.querySelector('[data-route-loading]'), Math.round(scrollY), document.documentElement.scrollHeight, document.documentElement.dataset.nav || '-', document.body.getElementsByTagName('*').length].join(' ')); if (n < 1500) setTimeout(tick, 16); };
            tick();
            document.querySelector('a[href="/restaurant/chipotle"]')?.click(); 1
            """
            webView.evaluateJavaScript(probe, completionHandler: nil)
            DispatchQueue.main.asyncAfter(deadline: .now() + 2.0) { [weak self] in
                webView.evaluateJavaScript("window.__navlog.join('\\n')") { [weak self] result, _ in
                    let log = ((result as? String) ?? "no log") + "\n\nnative:\n" + (self?.slideLog ?? "")
                    try? log.write(to: folder.appendingPathComponent("navlog.txt"), atomically: true, encoding: .utf8)
                }
            }
            DispatchQueue.main.asyncAfter(deadline: .now() + 2.5) { [weak self] in
                shot("4-after-slide")
                let state = self?.bar.map { "bar hidden=\($0.isHidden) alpha=\($0.alpha)\n" } ?? "no bar\n"
                // And a ready-made item, which opens in the builder.
                webView.evaluateJavaScript("[...document.querySelectorAll('button,a')].find(b => /Double High Protein Bowl/.test(b.getAttribute('aria-label') || b.textContent || ''))?.click(); 1", completionHandler: nil)
                DispatchQueue.main.asyncAfter(deadline: .now() + 3) { [weak self] in
                    shot("5-builder")
                    let builder = self?.bar.map { "bar hidden=\($0.isHidden) alpha=\($0.alpha)\n" } ?? "no bar\n"
                    try? (state + builder + "\n" + (self?.slideLog ?? "")).write(to: folder.appendingPathComponent("after-slide.txt"), atomically: true, encoding: .utf8)
                    try? "done".write(to: folder.appendingPathComponent("done.txt"), atomically: true, encoding: .utf8)
                }
            }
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
