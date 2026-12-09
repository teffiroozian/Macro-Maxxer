import UIKit
import Capacitor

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

// The four tabs sit in one glass capsule that is exactly the frame the web
// app reports, the same height as the Order circle beside it. Everything is
// laid out by hand so the size never depends on what UITabBar decides. Press
// and slide across the tabs and the highlight follows your finger; let go to
// open that tab.
@available(iOS 26.0, *)
final class GlassTabBar: UIView {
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

    private final class ItemView: UIView {
        let icon = UIImageView()
        let title = UILabel()
        var activate: (() -> Void)?

        override init(frame: CGRect) {
            super.init(frame: frame)
            isUserInteractionEnabled = false
            isAccessibilityElement = true
            accessibilityTraits = .button
            icon.contentMode = .scaleAspectFit
            title.font = .systemFont(ofSize: 10, weight: .semibold)
            title.textAlignment = .center
            addSubview(icon)
            addSubview(title)
        }

        required init?(coder: NSCoder) { fatalError("init(coder:) has not been implemented") }

        override func layoutSubviews() {
            super.layoutSubviews()
            // A 24pt icon over a 12pt label line, centered together.
            let iconSize: CGFloat = 24
            let gap: CGFloat = 2
            let textHeight: CGFloat = 12
            let top = (bounds.height - iconSize - gap - textHeight) / 2
            icon.frame = CGRect(x: (bounds.width - iconSize) / 2, y: top, width: iconSize, height: iconSize)
            title.frame = CGRect(x: 0, y: top + iconSize + gap, width: bounds.width, height: textHeight)
        }

        override func accessibilityActivate() -> Bool {
            activate?()
            return activate != nil
        }
    }

    private let tabsGlass = UIVisualEffectView()
    private let pill = UIView()
    private var itemViews: [ItemView] = []
    private let orderGlass = UIVisualEffectView()
    private let orderButton = UIButton(type: .custom)
    private let badgeLabel = UILabel()
    private var state = GlassTabBarState(visible: false, active: "", badge: 0, dark: false, frame: .zero)
    // What the bar shows right now. A tap sets it at once, so the icon turns
    // green on touch instead of after the page has changed.
    private var shownActive = ""
    // The tab under the finger while it is held down on the bar.
    private var trackingIndex: Int?
    private var tappedAt: Date?
    private var hasLaidOut = false
    private let inset: CGFloat = 4

    override init(frame: CGRect) {
        super.init(frame: frame)
        backgroundColor = .clear
        isHidden = true
        alpha = 0

        tabsGlass.effect = UIGlassEffect()
        tabsGlass.clipsToBounds = true
        tabsGlass.cornerConfiguration = .capsule()
        addSubview(tabsGlass)

        pill.isUserInteractionEnabled = false
        pill.backgroundColor = UIColor.label.withAlphaComponent(0.08)
        tabsGlass.contentView.addSubview(pill)

        itemViews = tabs.map { tab in
            let view = ItemView()
            view.title.text = tab.label
            view.accessibilityLabel = tab.label
            view.accessibilityIdentifier = "tab-\(tab.id)"
            view.activate = { [weak self] in self?.select(tab.id) }
            tabsGlass.contentView.addSubview(view)
            return view
        }
        tabsGlass.contentView.accessibilityElements = itemViews

        // Zero delay, so it reads a plain tap and a hold-and-slide alike.
        let press = UILongPressGestureRecognizer(target: self, action: #selector(pressed(_:)))
        press.minimumPressDuration = 0
        press.allowableMovement = .greatestFiniteMagnitude
        tabsGlass.addGestureRecognizer(press)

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

    private let tapHaptic = UISelectionFeedbackGenerator()

    private func index(at x: CGFloat) -> Int {
        let width = max(1, tabsGlass.bounds.width - inset * 2)
        let slot = width / CGFloat(tabs.count)
        return min(tabs.count - 1, max(0, Int((x - inset) / slot)))
    }

    @objc private func pressed(_ press: UILongPressGestureRecognizer) {
        let point = press.location(in: tabsGlass)
        switch press.state {
        case .began:
            tapHaptic.prepare()
            trackingIndex = index(at: point.x)
            configure(animated: true)
        case .changed:
            let next = index(at: point.x)
            if next != trackingIndex {
                trackingIndex = next
                // A tick each time the highlight moves to another tab.
                tapHaptic.selectionChanged()
                configure(animated: true)
            }
        case .ended:
            let final = trackingIndex ?? index(at: point.x)
            trackingIndex = nil
            // Lifting well outside the bar cancels, like sliding off a button.
            if tabsGlass.bounds.insetBy(dx: -24, dy: -40).contains(point) {
                select(tabs[final].id)
            } else {
                configure(animated: true)
            }
        default:
            trackingIndex = nil
            configure(animated: true)
        }
    }

    private func select(_ id: String) {
        // A light tick on every tab tap, as system tab bars give.
        tapHaptic.selectionChanged()
        tappedAt = Date()
        shownActive = id
        configure(animated: true)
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
        if next.frame != previous.frame || !hasLaidOut {
            setNeedsLayout()
            layoutIfNeeded()
        }
        configure(animated: hasLaidOut)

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

    private func slotFrame(_ index: Int) -> CGRect {
        let width = max(0, tabsGlass.bounds.width - inset * 2)
        let slot = width / CGFloat(tabs.count)
        return CGRect(x: inset + slot * CGFloat(index), y: inset, width: slot, height: max(0, tabsGlass.bounds.height - inset * 2))
    }

    private func configure(animated: Bool) {
        let activeIndex = tabs.firstIndex { $0.id == shownActive }
        let highlighted = trackingIndex ?? activeIndex

        for (index, view) in itemViews.enumerated() {
            let on = index == highlighted
            view.icon.image = UIImage(named: on ? tabs[index].selectedImage : tabs[index].image)
            view.icon.tintColor = on ? green : .label
            view.title.textColor = on ? green : .label
            view.accessibilityTraits = index == activeIndex ? [.button, .selected] : .button
        }

        let movePill = {
            if let highlighted {
                self.pill.frame = self.slotFrame(highlighted)
                self.pill.layer.cornerRadius = self.pill.bounds.height / 2
                self.pill.alpha = 1
                // Swells a little while a finger is holding it.
                self.pill.transform = self.trackingIndex == nil ? .identity : CGAffineTransform(scaleX: 1.06, y: 1.06)
            } else {
                self.pill.alpha = 0
                self.pill.transform = .identity
            }
        }
        // Set the frame with no transform on, then put the swell back.
        if animated && !UIAccessibility.isReduceMotionEnabled && pill.alpha > 0 && highlighted != nil {
            UIView.animate(withDuration: 0.32, delay: 0, usingSpringWithDamping: 0.82, initialSpringVelocity: 0.4, options: [.beginFromCurrentState, .allowUserInteraction]) {
                self.pill.transform = .identity
                movePill()
            }
        } else {
            pill.transform = .identity
            movePill()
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

        // The capsule and the circle share one height and one top edge.
        let height = frame.height
        let gap: CGFloat = 10
        let tabsWidth = max(0, frame.width - height - gap)
        tabsGlass.frame = CGRect(x: frame.minX, y: frame.minY, width: tabsWidth, height: height)
        for (index, view) in itemViews.enumerated() {
            view.frame = slotFrame(index)
        }
        orderGlass.frame = CGRect(x: frame.minX + tabsWidth + gap, y: frame.minY, width: height, height: height)
        orderButton.frame = orderGlass.bounds

        let badgeWidth = max(18, badgeLabel.intrinsicContentSize.width + 10)
        badgeLabel.frame = CGRect(x: orderGlass.frame.maxX - badgeWidth - 6, y: orderGlass.frame.minY + 6, width: badgeWidth, height: 18)
        if trackingIndex == nil { configure(animated: false) }
    }
}
