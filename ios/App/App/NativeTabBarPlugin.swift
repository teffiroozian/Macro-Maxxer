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
    ]

    private var bar: UIView?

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

@available(iOS 26.0, *)
final class GlassTabBar: UIView {
    var onTap: ((String) -> Void)?

    private struct Tab {
        let id: String
        let label: String
        let symbol: String
    }

    private let tabs = [
        Tab(id: "home", label: "Home", symbol: "house"),
        Tab(id: "search", label: "Restaurants", symbol: "storefront"),
        Tab(id: "saved", label: "Saved", symbol: "bookmark"),
        Tab(id: "profile", label: "Profile", symbol: "person.crop.circle"),
    ]
    private let green = UIColor { traits in
        traits.userInterfaceStyle == .dark
            ? UIColor(red: 0.20, green: 0.83, blue: 0.60, alpha: 1)
            : UIColor(red: 0.016, green: 0.47, blue: 0.34, alpha: 1)
    }

    private let container = UIVisualEffectView(effect: UIGlassContainerEffect())
    private let tabsGlass = UIVisualEffectView()
    private let orderGlass = UIVisualEffectView()
    private let lens = UIView()
    private var tabButtons: [UIButton] = []
    private let orderButton = UIButton(type: .custom)
    private let badgeLabel = UILabel()
    private var state = GlassTabBarState(visible: false, active: "", badge: 0, dark: false, frame: .zero)
    private var hasLaidOut = false

    override init(frame: CGRect) {
        super.init(frame: frame)
        backgroundColor = .clear
        isHidden = true
        alpha = 0

        addSubview(container)
        container.contentView.addSubview(tabsGlass)
        container.contentView.addSubview(orderGlass)

        let tabsEffect = UIGlassEffect()
        tabsEffect.isInteractive = true
        tabsGlass.effect = tabsEffect
        tabsGlass.clipsToBounds = true

        lens.isUserInteractionEnabled = false
        tabsGlass.contentView.addSubview(lens)

        for tab in tabs {
            let button = UIButton(type: .custom)
            button.accessibilityLabel = tab.label
            button.accessibilityIdentifier = "tab-\(tab.id)"
            button.addAction(UIAction { [weak self] _ in self?.onTap?(tab.id) }, for: .touchUpInside)
            tabsGlass.contentView.addSubview(button)
            tabButtons.append(button)
        }

        orderGlass.clipsToBounds = true
        orderButton.accessibilityIdentifier = "tab-order"
        orderButton.addAction(UIAction { [weak self] _ in self?.onTap?("order") }, for: .touchUpInside)
        orderGlass.contentView.addSubview(orderButton)

        badgeLabel.font = .systemFont(ofSize: 11, weight: .bold)
        badgeLabel.textColor = .white
        badgeLabel.textAlignment = .center
        badgeLabel.backgroundColor = green
        badgeLabel.layer.cornerRadius = 9
        badgeLabel.layer.masksToBounds = true
        badgeLabel.isUserInteractionEnabled = false
        orderGlass.contentView.addSubview(badgeLabel)
    }

    required init?(coder: NSCoder) { fatalError("init(coder:) has not been implemented") }

    // Only the glass shapes take touches; everything else falls to the web view.
    override func hitTest(_ point: CGPoint, with event: UIEvent?) -> UIView? {
        guard !isHidden, alpha > 0.01 else { return nil }
        let hit = super.hitTest(point, with: event)
        return hit === self || hit === container || hit === container.contentView ? nil : hit
    }

    func apply(_ next: GlassTabBarState) {
        let previous = state
        state = next
        overrideUserInterfaceStyle = next.dark ? .dark : .light

        configureButtons()
        setNeedsLayout()

        if next.visible != previous.visible || !hasLaidOut {
            if next.visible { isHidden = false }
            UIView.animate(withDuration: 0.18, delay: 0, options: [.beginFromCurrentState, .allowUserInteraction]) {
                self.alpha = next.visible ? 1 : 0
            } completion: { _ in
                if !self.state.visible { self.isHidden = true }
            }
        }

        let tabChanged = previous.active != next.active
        if tabChanged && hasLaidOut {
            UIView.animate(withDuration: 0.42, delay: 0, usingSpringWithDamping: 0.78, initialSpringVelocity: 0.4,
                           options: [.beginFromCurrentState, .allowUserInteraction]) {
                self.layoutIfNeeded()
            }
        } else {
            layoutIfNeeded()
        }

        if next.badge > previous.badge && hasLaidOut && !UIAccessibility.isReduceMotionEnabled {
            badgeLabel.transform = CGAffineTransform(scaleX: 1.3, y: 1.3)
            UIView.animate(withDuration: 0.3, delay: 0, usingSpringWithDamping: 0.5, initialSpringVelocity: 0.8) {
                self.badgeLabel.transform = .identity
            }
        }
        hasLaidOut = true
    }

    private func configureButtons() {
        for (index, tab) in tabs.enumerated() {
            let selected = tab.id == state.active
            var config = UIButton.Configuration.plain()
            config.image = UIImage(systemName: selected ? "\(tab.symbol).fill" : tab.symbol)
                ?? UIImage(systemName: tab.symbol)
            config.preferredSymbolConfigurationForImage = UIImage.SymbolConfiguration(pointSize: 19, weight: .medium)
            config.imagePlacement = .top
            config.imagePadding = 3
            config.contentInsets = .zero
            var title = AttributedString(tab.label)
            title.font = .systemFont(ofSize: 10, weight: selected ? .semibold : .medium)
            config.attributedTitle = title
            config.titleLineBreakMode = .byTruncatingTail
            config.baseForegroundColor = selected ? green : .label
            tabButtons[index].configuration = config
            tabButtons[index].accessibilityTraits = selected ? [.button, .selected] : .button
        }

        let orderActive = state.active == "order"
        let orderEffect = UIGlassEffect()
        orderEffect.isInteractive = true
        orderEffect.tintColor = orderActive ? green : nil
        orderGlass.effect = orderEffect

        var orderConfig = UIButton.Configuration.plain()
        orderConfig.image = UIImage(systemName: orderActive ? "bag.fill" : "bag")
        orderConfig.preferredSymbolConfigurationForImage = UIImage.SymbolConfiguration(pointSize: 21, weight: .medium)
        orderConfig.baseForegroundColor = orderActive ? .white : .label
        orderButton.configuration = orderConfig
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
        container.frame = frame

        let height = frame.height
        let gap: CGFloat = 10
        let tabsWidth = max(0, frame.width - height - gap)
        tabsGlass.frame = CGRect(x: 0, y: 0, width: tabsWidth, height: height)
        tabsGlass.cornerConfiguration = .capsule()
        orderGlass.frame = CGRect(x: tabsWidth + gap, y: 0, width: height, height: height)
        orderGlass.cornerConfiguration = .capsule()

        let inset: CGFloat = 4
        let slot = (tabsWidth - inset * 2) / CGFloat(tabs.count)
        for (index, button) in tabButtons.enumerated() {
            button.frame = CGRect(x: inset + slot * CGFloat(index), y: inset, width: slot, height: height - inset * 2)
        }

        if let activeIndex = tabs.firstIndex(where: { $0.id == state.active }) {
            lens.alpha = 1
            lens.frame = tabButtons[activeIndex].frame
        } else {
            lens.alpha = 0
        }
        lens.layer.cornerRadius = (height - inset * 2) / 2
        lens.layer.cornerCurve = .continuous
        lens.backgroundColor = UIColor { traits in
            traits.userInterfaceStyle == .dark
                ? UIColor.white.withAlphaComponent(0.12)
                : UIColor(red: 0.47, green: 0.47, blue: 0.5, alpha: 0.14)
        }

        orderButton.frame = orderGlass.bounds
        let badgeWidth = max(18, badgeLabel.intrinsicContentSize.width + 10)
        badgeLabel.frame = CGRect(x: height - badgeWidth - 8, y: 8, width: badgeWidth, height: 18)
    }
}
