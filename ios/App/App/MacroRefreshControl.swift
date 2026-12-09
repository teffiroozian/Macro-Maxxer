import UIKit
import WebKit

// Pull-to-refresh for the tab pages, done in UIKit so it moves with the
// scroll view frame for frame. Pull past the top and a protein, carbs and fat
// ring fills in; let go once it's full and the page is held open under the
// spinning ring, then settles back. JS turns it on per page and gets a
// "refresh" event to reload what it shows.
final class MacroRefreshControl: NSObject {
    var onRefresh: (() -> Void)?

    var enabled = false {
        didSet {
            if !enabled { finish(animated: false) }
            ring.isHidden = !enabled
        }
    }

    // Distance past the top that arms a refresh, and the gap held open while it spins.
    private let threshold: CGFloat = 80
    private let hold: CGFloat = 64
    private let spinTime: TimeInterval = 0.7

    private weak var scrollView: UIScrollView?
    private weak var host: UIView?
    private let ring = RingView(frame: CGRect(x: 0, y: 0, width: 30, height: 30))
    private var offsetObservation: NSKeyValueObservation?
    private var armed = false
    private var refreshing = false
    private let haptic = UISelectionFeedbackGenerator()

    init(webView: WKWebView, host: UIView) {
        self.scrollView = webView.scrollView
        self.host = host
        super.init()
        ring.isHidden = true
        ring.alpha = 0
        ring.isUserInteractionEnabled = false
        host.addSubview(ring)
        webView.scrollView.panGestureRecognizer.addTarget(self, action: #selector(panned(_:)))
        offsetObservation = webView.scrollView.observe(\.contentOffset, options: [.new]) { [weak self] _, _ in
            self?.update()
        }
    }

    func setDark(_ dark: Bool) {
        ring.dark = dark
    }

    func bringToFront() {
        host?.bringSubviewToFront(ring)
    }

    // How far the content is pulled down past its resting top.
    private var pull: CGFloat {
        guard let scrollView else { return 0 }
        let restingTop = scrollView.adjustedContentInset.top - (refreshing ? hold : 0)
        return max(0, -(scrollView.contentOffset.y + restingTop))
    }

    private func update() {
        guard enabled, let scrollView, let host else { return }
        let distance = pull
        let progress = refreshing ? 1 : min(1, distance / threshold)
        let top = host.safeAreaInsets.top
        // The ring rides in the middle of the gap the pull opens, and never
        // climbs under the status bar.
        let centerY = top + max(18, min(distance, hold + 24) / 2)
        ring.center = CGPoint(x: host.bounds.midX, y: centerY)
        if !refreshing {
            ring.progress = progress
            ring.alpha = min(1, max(0, (distance - 8) / 28))
        }
        if scrollView.isDragging && !refreshing {
            let ready = distance >= threshold
            if ready != armed {
                armed = ready
                if ready { haptic.selectionChanged() }
            }
        }
    }

    @objc private func panned(_ pan: UIPanGestureRecognizer) {
        guard enabled else { return }
        switch pan.state {
        case .began:
            haptic.prepare()
        case .ended, .cancelled, .failed:
            if armed && !refreshing { begin() }
            armed = false
        default:
            break
        }
    }

    private func begin() {
        guard let scrollView else { return }
        refreshing = true
        ring.progress = 1
        ring.alpha = 1
        ring.spin()
        // Hold the page open under the ring; the scroll view settles onto the
        // new inset by itself as the finger lets go.
        var inset = scrollView.contentInset
        inset.top += hold
        scrollView.contentInset = inset
        onRefresh?()
        DispatchQueue.main.asyncAfter(deadline: .now() + spinTime) { [weak self] in
            self?.finish(animated: true)
        }
    }

    private func finish(animated: Bool) {
        guard refreshing, let scrollView else { return }
        refreshing = false
        UIImpactFeedbackGenerator(style: .light).impactOccurred()
        var inset = scrollView.contentInset
        inset.top -= hold
        let settle = {
            scrollView.contentInset = inset
            if scrollView.contentOffset.y < -scrollView.adjustedContentInset.top {
                scrollView.contentOffset.y = -scrollView.adjustedContentInset.top
            }
            self.ring.alpha = 0
        }
        if animated && !UIAccessibility.isReduceMotionEnabled {
            UIView.animate(withDuration: 0.35, delay: 0, usingSpringWithDamping: 1, initialSpringVelocity: 0, options: [.allowUserInteraction, .beginFromCurrentState], animations: settle) { _ in
                self.ring.stopSpinning()
            }
        } else {
            settle()
            ring.stopSpinning()
        }
    }
}

// Three macro arcs on a faint track, the same ring as the app's macro bars.
private final class RingView: UIView {
    var progress: CGFloat = 0 { didSet { layoutArcs() } }
    var dark = false { didSet { applyColors() } }

    private let track = CAShapeLayer()
    private let arcs = [CAShapeLayer(), CAShapeLayer(), CAShapeLayer()]
    // Share of one lap each arc reaches when full, and where it starts.
    private let lengths: [CGFloat] = [0.32, 0.27, 0.2]
    private let starts: [CGFloat] = [0, 0.37, 0.69]

    override init(frame: CGRect) {
        super.init(frame: frame)
        let lineWidth: CGFloat = 4
        let path = UIBezierPath(
            arcCenter: CGPoint(x: bounds.midX, y: bounds.midY),
            radius: bounds.width / 2 - lineWidth / 2,
            startAngle: -.pi / 2,
            endAngle: .pi * 1.5,
            clockwise: true
        ).cgPath
        for shape in [track] + arcs {
            shape.path = path
            shape.fillColor = nil
            shape.lineWidth = lineWidth
            shape.lineCap = .round
            shape.frame = bounds
            layer.addSublayer(shape)
        }
        applyColors()
        layoutArcs()
    }

    required init?(coder: NSCoder) { fatalError("init(coder:) has not been implemented") }

    private func applyColors() {
        // Protein, carbs, fat: the app's light and dark macro colors.
        let light: [UInt32] = [0xc2410c, 0xca8a04, 0x2563eb]
        let darkColors: [UInt32] = [0xf96306, 0xf9c406, 0x336dfa]
        for (index, arc) in arcs.enumerated() {
            arc.strokeColor = UIColor(hex: dark ? darkColors[index] : light[index]).cgColor
        }
        track.strokeColor = UIColor(hex: dark ? 0x334155 : 0xe2e8f0).cgColor
    }

    private func layoutArcs() {
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        for (index, arc) in arcs.enumerated() {
            arc.strokeStart = starts[index]
            arc.strokeEnd = starts[index] + max(0.001, lengths[index] * progress)
        }
        transform = CGAffineTransform(rotationAngle: progress * .pi * 0.8)
        CATransaction.commit()
    }

    func spin() {
        let spin = CABasicAnimation(keyPath: "transform.rotation.z")
        spin.byValue = CGFloat.pi * 2
        spin.duration = 0.8
        spin.repeatCount = .infinity
        layer.add(spin, forKey: "spin")
    }

    func stopSpinning() {
        layer.removeAnimation(forKey: "spin")
    }
}

private extension UIColor {
    convenience init(hex: UInt32) {
        self.init(
            red: CGFloat((hex >> 16) & 0xff) / 255,
            green: CGFloat((hex >> 8) & 0xff) / 255,
            blue: CGFloat(hex & 0xff) / 255,
            alpha: 1
        )
    }
}
