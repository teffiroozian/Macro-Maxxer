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
    private var bottomBackdrop: BottomOverscrollBackdrop?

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
                self.refresher = refresher
            }
            self.refresher?.enabled = enabled
            self.refresher?.bringToFront()
            if let bar = self.bar { host.bringSubviewToFront(bar) }
            call.resolve()
        }
    }

    // Paints everything behind the page in the page color, so a pull or a
    // bounce past either end never shows black.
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
            if self.bottomBackdrop == nil {
                self.bottomBackdrop = BottomOverscrollBackdrop(scrollView: webView.scrollView)
            }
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

// The four tabs are a real UITabBar, so they get everything iOS tab bars do:
// Liquid Glass, the lens that follows your finger when you hold and slide
// across the tabs, and instant selection. Icons only, no labels. The Order
// bag is its own glass circle beside it.
@available(iOS 26.0, *)
final class GlassTabBar: UIView, UITabBarDelegate {
    var onTap: ((String) -> Void)?

    private struct Tab {
        let id: String
        let label: String
        let symbol: String
        let selectedSymbol: String
    }

    private let tabs = [
        Tab(id: "home", label: "Home", symbol: "house", selectedSymbol: "house.fill"),
        Tab(id: "search", label: "Search", symbol: "magnifyingglass", selectedSymbol: "magnifyingglass"),
        Tab(id: "saved", label: "Saved", symbol: "bookmark", selectedSymbol: "bookmark.fill"),
        Tab(id: "profile", label: "Profile", symbol: "person.crop.circle", selectedSymbol: "person.crop.circle.fill"),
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
            let config = UIImage.SymbolConfiguration(pointSize: 22, weight: .medium)
            let item = UITabBarItem(
                title: nil,
                image: UIImage(systemName: tab.symbol, withConfiguration: config),
                selectedImage: UIImage(systemName: tab.selectedSymbol, withConfiguration: config)
            )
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
        tabBar.frame = CGRect(x: frame.minX, y: frame.minY, width: tabsWidth, height: height)
        orderGlass.frame = CGRect(x: frame.minX + tabsWidth + gap, y: frame.minY, width: height, height: height)
        orderButton.frame = orderGlass.bounds

        let badgeWidth = max(18, badgeLabel.intrinsicContentSize.width + 10)
        badgeLabel.frame = CGRect(x: orderGlass.frame.maxX - badgeWidth - 6, y: orderGlass.frame.minY + 6, width: badgeWidth, height: 18)
    }
}
